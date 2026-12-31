import { BadRequestException } from "@nestjs/common";
import { OrdersService } from "./orders.service";
import type { PrismaService } from "../prisma/prisma.service";
import type { PaymentSettingsService } from "../payment-settings/payment-settings.service";
import type { WalletsService } from "../wallets/wallets.service";

interface VendorOrderCreateData {
  vendorId: string;
  subtotal: number;
  commissionAmount: number;
  vendorPayoutAmount: number;
  companyAmount: number;
  developerAmount: number;
  superAdminAmount: number;
}

interface MockPrisma {
  address: { findUnique: jest.Mock };
  cart: { findUnique: jest.Mock };
  appSettings: { findFirst: jest.Mock };
  order: { create: jest.Mock; findUniqueOrThrow: jest.Mock };
  vendorOrder: { create: jest.Mock };
  product: { updateMany: jest.Mock };
  cartItem: { deleteMany: jest.Mock };
  $transaction: jest.Mock;
}

// Matches PlatformPaymentSettings' schema defaults so the math below lines
// up with production behavior without needing to special-case the test.
const DEFAULT_PAYMENT_SETTINGS = {
  companySharePercent: 70,
  developerSharePercent: 30,
  superAdminFeePercent: 0.1,
};

describe("OrdersService.checkout", () => {
  let service: OrdersService;
  let prisma: MockPrisma;
  let paymentSettingsService: { get: jest.Mock };
  let walletsService: WalletsService;

  beforeEach(() => {
    prisma = {
      address: { findUnique: jest.fn() },
      cart: { findUnique: jest.fn() },
      // Defaults to no delivery fee configured, matching AppSettings'
      // schema default — individual tests override this to cover the fee
      // being folded into totalAmount.
      appSettings: { findFirst: jest.fn().mockResolvedValue({ deliveryFee: 0 }) },
      order: { create: jest.fn(), findUniqueOrThrow: jest.fn() },
      vendorOrder: { create: jest.fn() },
      // Defaults to "won the race" (matched a row and decremented it) —
      // the one test covering the lost-race path overrides this.
      product: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      cartItem: { deleteMany: jest.fn() },
      $transaction: jest.fn(),
    };
    paymentSettingsService = {
      get: jest.fn().mockResolvedValue(DEFAULT_PAYMENT_SETTINGS),
    };
    walletsService = {} as WalletsService;
    service = new OrdersService(
      prisma as unknown as PrismaService,
      paymentSettingsService as unknown as PaymentSettingsService,
      walletsService,
    );
  });

  it("throws when the address does not belong to the buyer", async () => {
    prisma.address.findUnique.mockResolvedValue({
      id: "addr-1",
      userId: "someone-else",
    });

    await expect(
      service.checkout("buyer-1", { addressId: "addr-1" }),
    ).rejects.toThrow();
  });

  it("throws when the cart is empty", async () => {
    prisma.address.findUnique.mockResolvedValue({
      id: "addr-1",
      userId: "buyer-1",
    });
    prisma.cart.findUnique.mockResolvedValue({ id: "cart-1", items: [] });

    await expect(
      service.checkout("buyer-1", { addressId: "addr-1" }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("throws when requested quantity exceeds stock", async () => {
    prisma.address.findUnique.mockResolvedValue({
      id: "addr-1",
      userId: "buyer-1",
    });
    prisma.cart.findUnique.mockResolvedValue({
      id: "cart-1",
      items: [
        {
          productId: "p1",
          quantity: 5,
          priceAtAdd: 1000,
          product: {
            id: "p1",
            title: "Widget",
            stock: 2,
            approvalStatus: "APPROVED",
            status: "ACTIVE",
            vendorId: "v1",
            currency: "NGN",
            vendor: { commissionRate: 10, status: "APPROVED" },
          },
        },
      ],
    });

    await expect(
      service.checkout("buyer-1", { addressId: "addr-1" }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("splits a multi-vendor cart into one VendorOrder per vendor with correct commission math", async () => {
    prisma.address.findUnique.mockResolvedValue({
      id: "addr-1",
      userId: "buyer-1",
    });
    prisma.cart.findUnique.mockResolvedValue({
      id: "cart-1",
      items: [
        {
          productId: "p1",
          quantity: 2,
          priceAtAdd: 1000,
          product: {
            id: "p1",
            title: "Widget A",
            stock: 10,
            approvalStatus: "APPROVED",
            status: "ACTIVE",
            vendorId: "vendor-A",
            currency: "NGN",
            vendor: { commissionRate: 10, status: "APPROVED" },
          },
        },
        {
          productId: "p2",
          quantity: 1,
          priceAtAdd: 5000,
          product: {
            id: "p2",
            title: "Widget B",
            stock: 10,
            approvalStatus: "APPROVED",
            status: "ACTIVE",
            vendorId: "vendor-B",
            currency: "NGN",
            vendor: { commissionRate: 20, status: "APPROVED" },
          },
        },
      ],
    });

    const createdVendorOrders: VendorOrderCreateData[] = [];
    prisma.vendorOrder.create.mockImplementation(
      ({ data }: { data: VendorOrderCreateData }) => {
        createdVendorOrders.push(data);
        return Promise.resolve(data);
      },
    );
    prisma.order.create.mockResolvedValue({ id: "order-1" });
    prisma.order.findUniqueOrThrow.mockResolvedValue({
      id: "order-1",
      vendorOrders: createdVendorOrders,
    });

    prisma.$transaction.mockImplementation(
      async (cb: (tx: MockPrisma) => Promise<unknown>) => cb(prisma),
    );

    const result = await service.checkout("buyer-1", { addressId: "addr-1" });

    expect(prisma.vendorOrder.create).toHaveBeenCalledTimes(2);

    const vendorAOrder = createdVendorOrders.find(
      (o) => o.vendorId === "vendor-A",
    );
    expect(vendorAOrder?.subtotal).toBe(2000);
    expect(vendorAOrder?.commissionAmount).toBe(200);
    expect(vendorAOrder?.vendorPayoutAmount).toBe(1800);
    // companyAmount + developerAmount subdivide commissionAmount (200 @ 70/30).
    expect(vendorAOrder?.companyAmount).toBe(140);
    expect(vendorAOrder?.developerAmount).toBe(60);
    // Flat 0.10% of subtotal, independent of the commission split.
    expect(vendorAOrder?.superAdminAmount).toBe(2);

    const vendorBOrder = createdVendorOrders.find(
      (o) => o.vendorId === "vendor-B",
    );
    expect(vendorBOrder?.subtotal).toBe(5000);
    expect(vendorBOrder?.commissionAmount).toBe(1000);
    expect(vendorBOrder?.vendorPayoutAmount).toBe(4000);
    expect(vendorBOrder?.companyAmount).toBe(700);
    expect(vendorBOrder?.developerAmount).toBe(300);
    expect(vendorBOrder?.superAdminAmount).toBe(5);

    expect(prisma.cartItem.deleteMany).toHaveBeenCalledWith({
      where: { cartId: "cart-1" },
    });
    expect(result).toBeDefined();
  });

  it("adds the platform's delivery fee to the order total without touching vendor payouts", async () => {
    prisma.address.findUnique.mockResolvedValue({
      id: "addr-1",
      userId: "buyer-1",
    });
    prisma.cart.findUnique.mockResolvedValue({
      id: "cart-1",
      items: [
        {
          productId: "p1",
          quantity: 2,
          priceAtAdd: 1000,
          product: {
            id: "p1",
            title: "Widget",
            stock: 10,
            approvalStatus: "APPROVED",
            status: "ACTIVE",
            vendorId: "vendor-A",
            currency: "NGN",
            vendor: { commissionRate: 10, status: "APPROVED" },
          },
        },
      ],
    });
    prisma.appSettings.findFirst.mockResolvedValue({ deliveryFee: 300 });

    prisma.vendorOrder.create.mockImplementation(({ data }: { data: VendorOrderCreateData }) =>
      Promise.resolve(data),
    );
    prisma.order.create.mockResolvedValue({ id: "order-1" });
    prisma.order.findUniqueOrThrow.mockResolvedValue({ id: "order-1", vendorOrders: [] });
    prisma.$transaction.mockImplementation(
      async (cb: (tx: MockPrisma) => Promise<unknown>) => cb(prisma),
    );

    await service.checkout("buyer-1", { addressId: "addr-1" });

    // Cart subtotal is 2000; the 300 delivery fee is added on top for the
    // amount actually charged, but doesn't change the vendor's subtotal/
    // commission math (asserted via the multi-vendor test above).
    expect(prisma.order.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ deliveryFee: 300, totalAmount: 2300 }),
    });
    const vendorOrderData = prisma.vendorOrder.create.mock.calls[0][0].data as VendorOrderCreateData;
    expect(vendorOrderData.subtotal).toBe(2000);
  });

  it("rejects the checkout if a concurrent order already claimed the last stock inside the transaction", async () => {
    prisma.address.findUnique.mockResolvedValue({
      id: "addr-1",
      userId: "buyer-1",
    });
    prisma.cart.findUnique.mockResolvedValue({
      id: "cart-1",
      items: [
        {
          productId: "p1",
          quantity: 1,
          priceAtAdd: 1000,
          product: {
            id: "p1",
            title: "Last One",
            stock: 1,
            approvalStatus: "APPROVED",
            status: "ACTIVE",
            vendorId: "vendor-A",
            currency: "NGN",
            vendor: { commissionRate: 10, status: "APPROVED" },
          },
        },
      ],
    });
    prisma.vendorOrder.create.mockResolvedValue({});
    prisma.order.create.mockResolvedValue({ id: "order-1" });
    // The pre-transaction stock check (stock: 1 >= quantity: 1) passes, but
    // another checkout won the race and already dropped stock to 0 by the
    // time this transaction's conditional update runs — count: 0 signals that.
    prisma.product.updateMany.mockResolvedValue({ count: 0 });
    prisma.$transaction.mockImplementation(
      async (cb: (tx: MockPrisma) => Promise<unknown>) => cb(prisma),
    );

    await expect(
      service.checkout("buyer-1", { addressId: "addr-1" }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each(["DELIVERED", "CANCELLED"])(
    "never reopens a %s vendor order, so it can't be paid out twice",
    async (status) => {
      const updateMany = jest.fn();
      service = new OrdersService(
        {
          vendorProfile: { findUnique: () => Promise.resolve({ id: "v1" }) },
          vendorOrder: {
            findUnique: () =>
              Promise.resolve({ id: "vo1", vendorId: "v1", status }),
            updateMany,
          },
        } as unknown as PrismaService,
        paymentSettingsService as unknown as PaymentSettingsService,
        walletsService,
      );
      for (const next of ["ACCEPTED", "SHIPPED", "DELIVERED"] as const) {
        await expect(
          service.updateVendorOrderStatus("u1", "vo1", { status: next }),
        ).rejects.toBeInstanceOf(BadRequestException);
      }
      expect(updateMany).not.toHaveBeenCalled();
    },
  );
});
