import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  Prisma,
  ProductApprovalStatus,
  ProductStatus,
  VendorOrderStatus,
  VendorStatus,
} from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { PaymentSettingsService } from "../payment-settings/payment-settings.service";
import { WalletsService } from "../wallets/wallets.service";
import { CheckoutDto } from "./dto/checkout.dto";
import { UpdateVendorOrderStatusDto } from "./dto/update-vendor-order-status.dto";
import { AdminOrdersQueryDto } from "./dto/admin-orders-query.dto";

const ORDER_INCLUDE = {
  vendorOrders: { include: { items: true } },
} satisfies Prisma.OrderInclude;

// Every field the admin transactions screen (and its export) needs to show
// per order — one buyer, delivery address, every vendor's sub-order with
// items, and every payment attempt (INITIATED/FAILED ones included, not
// just the successful one, so a failed gateway attempt is still visible).
const ADMIN_ORDER_INCLUDE = {
  buyer: { select: { firstName: true, lastName: true, email: true, phone: true } },
  address: true,
  vendorOrders: {
    include: { items: true, vendor: { select: { businessName: true } } },
  },
  payments: { orderBy: { createdAt: "desc" } },
} satisfies Prisma.OrderInclude;

export type AdminOrder = Prisma.OrderGetPayload<{ include: typeof ADMIN_ORDER_INCLUDE }>;

// Forward only. DELIVERED and CANCELLED are final: reopening a delivered
// order would let it be delivered, and paid out, a second time.
const NEXT_STATUSES: Record<VendorOrderStatus, VendorOrderStatus[]> = {
  PENDING: [],
  ACCEPTED: ["SHIPPED", "DELIVERED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentSettingsService: PaymentSettingsService,
    private readonly walletsService: WalletsService,
  ) {}

  async checkout(userId: string, dto: CheckoutDto) {
    const address = await this.prisma.address.findUnique({
      where: { id: dto.addressId },
    });
    if (!address || address.userId !== userId) {
      throw new NotFoundException("Address not found");
    }

    const cart = await this.prisma.cart.findUnique({
      where: { userId },
      include: {
        items: { include: { product: { include: { vendor: true } } } },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new BadRequestException("Your cart is empty");
    }

    for (const item of cart.items) {
      // Any of these can change after the product was added to a cart: the
      // vendor archives it, an edit goes back for review, or the vendor is
      // suspended.
      if (
        item.product.status !== ProductStatus.ACTIVE ||
        item.product.approvalStatus !== ProductApprovalStatus.APPROVED ||
        item.product.vendor.status !== VendorStatus.APPROVED
      ) {
        throw new BadRequestException(
          `"${item.product.title}" is not available right now. Remove it from your cart to continue.`,
        );
      }
      if (item.product.stock < item.quantity) {
        throw new BadRequestException(
          `Insufficient stock for "${item.product.title}"`,
        );
      }
    }
    // Re-checked with a conditional decrement inside the transaction below
    // (WHERE stock >= quantity) — this earlier check is just a fast-path
    // rejection with a specific product name; it can't by itself prevent two
    // concurrent checkouts from both passing it and then both decrementing,
    // which is the actual race the in-transaction guard closes.

    const itemsByVendor = new Map<string, typeof cart.items>();
    for (const item of cart.items) {
      const list = itemsByVendor.get(item.product.vendorId) ?? [];
      list.push(item);
      itemsByVendor.set(item.product.vendorId, list);
    }

    const itemsSubtotal = cart.items.reduce(
      (sum, item) => sum + Number(item.priceAtAdd) * item.quantity,
      0,
    );
    const currency = cart.items[0].product.currency;

    // Flat, platform-wide — not per vendor, so it isn't folded into any
    // VendorOrder's subtotal/commission math below and doesn't affect
    // vendor payouts. Snapshotted onto the order (not just added into
    // totalAmount) so the receipt can still show the split later even if
    // an admin changes the fee afterward.
    const appSettings = await this.prisma.appSettings.findFirst();
    const deliveryFee = Number(appSettings?.deliveryFee ?? 0);
    const totalAmount = itemsSubtotal + deliveryFee;

    const paymentSettings = await this.paymentSettingsService.get();
    const companySharePercent = Number(paymentSettings.companySharePercent);
    const superAdminFeePercent = Number(paymentSettings.superAdminFeePercent);

    const order = await this.prisma.$transaction(
      async (tx) => {
      const createdOrder = await tx.order.create({
        data: {
          buyerId: userId,
          addressId: dto.addressId,
          deliveryFee,
          totalAmount,
          currency,
        },
      });

      for (const [vendorId, items] of itemsByVendor) {
        const subtotal = items.reduce(
          (sum, item) => sum + Number(item.priceAtAdd) * item.quantity,
          0,
        );
        const commissionRate = Number(items[0].product.vendor.commissionRate);
        const commissionAmount =
          Math.round(subtotal * (commissionRate / 100) * 100) / 100;
        const vendorPayoutAmount =
          Math.round((subtotal - commissionAmount) * 100) / 100;
        // companyAmount/developerAmount subdivide commissionAmount itself
        // (not the vendor's cut) — developerAmount takes the rounding
        // remainder so the two always sum exactly back to commissionAmount.
        const companyAmount =
          Math.round(commissionAmount * (companySharePercent / 100) * 100) / 100;
        const developerAmount =
          Math.round((commissionAmount - companyAmount) * 100) / 100;
        // Flat extra cut of the sale itself, independent of the commission split.
        const superAdminAmount =
          Math.round(subtotal * (superAdminFeePercent / 100) * 100) / 100;

        await tx.vendorOrder.create({
          data: {
            orderId: createdOrder.id,
            vendorId,
            subtotal,
            commissionAmount,
            vendorPayoutAmount,
            companyAmount,
            developerAmount,
            superAdminAmount,
            items: {
              create: items.map((item) => ({
                productId: item.productId,
                title: item.product.title,
                price: item.priceAtAdd,
                quantity: item.quantity,
              })),
            },
          },
        });

        // updateMany + a stock >= quantity guard (rather than a plain
        // update() with decrement) closes the race between this and any
        // other concurrent checkout of the same product: only one of them
        // can win the conditional update once stock is too low, and the
        // other gets a count of 0 here instead of driving stock negative.
        // Run in parallel — each targets a different product row, so
        // there's no cross-item contention, and it keeps the whole
        // transaction well inside its timeout even for a large cart.
        const decrements = await Promise.all(
          items.map((item) =>
            tx.product.updateMany({
              where: { id: item.productId, stock: { gte: item.quantity } },
              data: { stock: { decrement: item.quantity } },
            }),
          ),
        );
        const raceLoser = items.find((_, i) => decrements[i].count === 0);
        if (raceLoser) {
          throw new BadRequestException(
            `Insufficient stock for "${raceLoser.product.title}"`,
          );
        }
      }

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      return tx.order.findUniqueOrThrow({
        where: { id: createdOrder.id },
        include: ORDER_INCLUDE,
      });
      },
      // Prisma's default interactive-transaction timeout is 5s, which this
      // multi-step transaction (order + per-vendor writes + stock updates)
      // can exceed under ordinary pooled-connection latency, well before
      // anything is actually wrong — surfacing as "Transaction already
      // closed... timeout was 5000 ms" and failing checkout outright.
      // Generous but bounded headroom instead of Prisma's default.
      { maxWait: 10000, timeout: 20000 },
    );

    return order;
  }

  async findMyOrders(userId: string) {
    return this.prisma.order.findMany({
      where: { buyerId: userId },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: "desc" },
    });
  }

  async findMyOrderById(userId: string, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: ORDER_INCLUDE,
    });
    if (!order || order.buyerId !== userId) {
      throw new NotFoundException("Order not found");
    }
    return order;
  }

  async findVendorOrders(userId: string) {
    const vendorProfile = await this.prisma.vendorProfile.findUnique({
      where: { userId },
    });
    if (!vendorProfile) {
      throw new ForbiddenException(
        "No vendor profile is associated with this account",
      );
    }

    return this.prisma.vendorOrder.findMany({
      where: { vendorId: vendorProfile.id },
      include: {
        items: true,
        order: { select: { id: true, status: true, createdAt: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async updateVendorOrderStatus(
    userId: string,
    vendorOrderId: string,
    dto: UpdateVendorOrderStatusDto,
  ) {
    const vendorProfile = await this.prisma.vendorProfile.findUnique({
      where: { userId },
    });
    if (!vendorProfile) {
      throw new ForbiddenException(
        "No vendor profile is associated with this account",
      );
    }

    const vendorOrder = await this.prisma.vendorOrder.findUnique({
      where: { id: vendorOrderId },
    });
    if (!vendorOrder || vendorOrder.vendorId !== vendorProfile.id) {
      throw new NotFoundException("Order not found");
    }
    if (vendorOrder.status === VendorOrderStatus.PENDING) {
      throw new BadRequestException(
        "Cannot update an order that has not been paid for yet",
      );
    }

    if (!NEXT_STATUSES[vendorOrder.status].includes(dto.status)) {
      throw new BadRequestException(
        `An order that is ${vendorOrder.status} can't be changed to ${dto.status}`,
      );
    }

    // Wallets are credited on delivery, not on payment — there's no
    // refund/dispute system yet, so this is the safest point to treat the
    // money as actually owed. DELIVERED is final and the update only applies
    // from the status read above, so an order can't be credited twice.
    return this.prisma.$transaction(
      async (tx) => {
        const { count } = await tx.vendorOrder.updateMany({
          where: { id: vendorOrderId, status: vendorOrder.status },
          data: { status: dto.status },
        });
        if (count === 0) {
          throw new ConflictException(
            "This order was just updated. Refresh and try again.",
          );
        }

        if (dto.status === VendorOrderStatus.DELIVERED) {
          await this.walletsService.creditVendorWallet(
            tx,
            vendorOrder.vendorId,
            Number(vendorOrder.vendorPayoutAmount),
            `Order delivered (${vendorOrderId})`,
            vendorOrderId,
          );
          await this.walletsService.creditPlatformWallet(
            tx,
            Number(vendorOrder.superAdminAmount),
            `Super-admin fee (${vendorOrderId})`,
            vendorOrderId,
          );
        }

        return tx.vendorOrder.findUniqueOrThrow({
          where: { id: vendorOrderId },
        });
      },
      { maxWait: 10000, timeout: 15000 },
    );
  }

  private buildAdminOrdersWhere(query: AdminOrdersQueryDto): Prisma.OrderWhereInput {
    const where: Prisma.OrderWhereInput = {};
    if (query.status) {
      where.status = query.status;
    }
    if (query.search) {
      where.buyer = {
        OR: [
          { firstName: { contains: query.search, mode: "insensitive" } },
          { lastName: { contains: query.search, mode: "insensitive" } },
          { email: { contains: query.search, mode: "insensitive" } },
        ],
      };
    }
    if (query.from || query.to) {
      where.createdAt = {
        ...(query.from && { gte: new Date(query.from) }),
        // End-of-day, not midnight — a `to` of today's date should still
        // include orders placed today, not exclude everything after 00:00.
        ...(query.to && { lte: new Date(`${query.to}T23:59:59.999Z`) }),
      };
    }
    return where;
  }

  // Every order on the platform, any buyer — see WithdrawalsController-style
  // ADMIN/SUPER_ADMIN gating on the controller side; this method itself
  // trusts the caller is already authorized.
  async findAllForAdmin(query: AdminOrdersQueryDto) {
    const where = this.buildAdminOrdersWhere(query);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const [data, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: ADMIN_ORDER_INCLUDE,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.order.count({ where }),
    ]);

    return { data, page, pageSize, total };
  }

  // Same filters as findAllForAdmin but unpaginated (capped) — feeds the
  // Excel/PDF export, which needs every matching row, not one page of them.
  async findAllForAdminExport(query: AdminOrdersQueryDto): Promise<AdminOrder[]> {
    const where = this.buildAdminOrdersWhere(query);
    return this.prisma.order.findMany({
      where,
      include: ADMIN_ORDER_INCLUDE,
      orderBy: { createdAt: "desc" },
      // A sane ceiling rather than truly unbounded — an admin exporting a
      // filtered slice (by status/date) will rarely hit this; one exporting
      // literally everything gets the most recent 10,000 rather than an
      // unbounded query that could take the DB (and this request) down.
      take: 10000,
    });
  }
}
