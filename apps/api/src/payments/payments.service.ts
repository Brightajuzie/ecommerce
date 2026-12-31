import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  NotificationType,
  OrderStatus,
  PaymentProvider,
  PaymentStatus,
  Prisma,
  VendorOrderStatus,
} from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { EmailService } from "../email/email.service";
import { NotificationsService } from "../notifications/notifications.service";
import {
  FlutterwaveTransferWebhookPayload,
  WalletsService,
} from "../wallets/wallets.service";
import { FlutterwaveService } from "./flutterwave/flutterwave.service";
import { OpayService, OpayCallbackPayload } from "./opay/opay.service";
import { InitiatePaymentDto } from "./dto/initiate-payment.dto";

export interface FlutterwaveWebhookBody {
  event?: string;
  data?: { tx_ref?: string };
}

export interface OpayWebhookBody {
  payload: OpayCallbackPayload;
  sha512: string;
  type: string;
}

// "pending" covers anything the gateway hasn't settled yet: nothing is
// recorded for it, a later webhook or reconcile() picks up the result.
type PaymentOutcome = "successful" | "failed" | "pending";

// Values typed by vendors and buyers end up in the HTML receipt.
const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly flutterwave: FlutterwaveService,
    private readonly opay: OpayService,
    private readonly notificationsService: NotificationsService,
    private readonly emailService: EmailService,
    private readonly walletsService: WalletsService,
  ) {}

  async initiate(userId: string, dto: InitiatePaymentDto) {
    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
      include: { buyer: true },
    });
    if (!order || order.buyerId !== userId) {
      throw new NotFoundException("Order not found");
    }
    if (order.status !== OrderStatus.PENDING_PAYMENT) {
      throw new BadRequestException("This order is not awaiting payment");
    }

    // Skips the gateway entirely rather than falling into the
    // FLUTTERWAVE/OPAY branches below — must be checked before them, not
    // folded into an `else`, since only two of the three providers ever
    // reach a real gateway call.
    if (dto.provider === PaymentProvider.COD) {
      return this.initiateCod(order);
    }

    const appUrl = this.configService.getOrThrow<string>("APP_URL");
    const reference = `IKS-${order.id}-${Date.now()}`;
    const amount = Number(order.totalAmount);
    const customerName = `${order.buyer.firstName} ${order.buyer.lastName}`;

    let checkoutUrl: string;

    if (dto.provider === PaymentProvider.FLUTTERWAVE) {
      const result = await this.flutterwave.initialize(
        reference,
        amount,
        order.currency,
        `${appUrl}/api/v1/payments/redirect/flutterwave?reference=${reference}`,
        {
          email: order.buyer.email,
          name: customerName,
          phoneNumber: order.buyer.phone ?? undefined,
        },
      );
      checkoutUrl = result.checkoutUrl;
    } else {
      const result = await this.opay.initialize(
        reference,
        Math.round(amount * 100),
        order.currency,
        `${appUrl}/api/v1/payments/redirect/opay?reference=${reference}`,
        `${appUrl}/api/v1/payments/webhook/opay`,
        {
          email: order.buyer.email,
          name: customerName,
          phone: order.buyer.phone ?? undefined,
        },
      );
      checkoutUrl = result.checkoutUrl;
    }

    await this.prisma.payment.create({
      data: {
        orderId: order.id,
        provider: dto.provider,
        providerReference: reference,
        amount,
        currency: order.currency,
        status: PaymentStatus.INITIATED,
      },
    });

    await this.prisma.order.update({
      where: { id: order.id },
      data: { paymentProvider: dto.provider, paymentReference: reference },
    });

    return { checkoutUrl, reference };
  }

  /**
   * "Pay on delivery" — cash/card collected by the vendor in person instead
   * of through a gateway. Marks the order PAID and every VendorOrder under
   * it ACCEPTED immediately (no webhook to wait on), which is exactly what
   * markPaymentResult() does for a real gateway payment — from here on a
   * COD order flows through the same fulfillment pipeline as any other:
   * OrdersService.updateVendorOrderStatus() still only credits the vendor
   * and platform wallets on the DELIVERED transition, so "paid" here means
   * "confirmed, cash due at the door", not "money already collected".
   */
  private async initiateCod(order: Prisma.OrderGetPayload<{ include: { buyer: true } }>) {
    const settings = await this.prisma.platformPaymentSettings.findFirst();
    if (!settings?.codEnabled) {
      throw new BadRequestException("Pay on delivery is not available right now");
    }

    const reference = `COD-${order.id}-${Date.now()}`;
    const amount = Number(order.totalAmount);

    await this.prisma.$transaction(
      async (tx) => {
        // Only one confirmation can win, e.g. on a double tap.
        const claimed = await tx.order.updateMany({
          where: { id: order.id, status: OrderStatus.PENDING_PAYMENT },
          data: {
            status: OrderStatus.PAID,
            paymentProvider: PaymentProvider.COD,
            paymentReference: reference,
          },
        });
        if (claimed.count === 0) {
          throw new BadRequestException("This order is not awaiting payment");
        }
        await tx.payment.create({
          data: {
            orderId: order.id,
            provider: PaymentProvider.COD,
            providerReference: reference,
            amount,
            currency: order.currency,
            status: PaymentStatus.SUCCESSFUL,
          },
        });
        await tx.vendorOrder.updateMany({
          where: { orderId: order.id },
          data: { status: VendorOrderStatus.ACCEPTED },
        });
      },
      { maxWait: 10000, timeout: 15000 },
    );

    // Best-effort, same as the gateway path in markPaymentResult().
    await this.creditReferralBonusIfFirstOrder(order.id).catch((error) =>
      this.logger.error("Referral bonus crediting failed", error),
    );
    await this.notifyOrderConfirmed(order.id).catch((error) =>
      this.logger.error("Order-confirmed notification failed", error),
    );

    return { reference };
  }

  async handleFlutterwaveWebhook(
    rawBody: Buffer,
    headers: { signature?: string; secretHash?: string },
    body: FlutterwaveWebhookBody,
  ) {
    if (!this.flutterwave.verifyWebhook(rawBody, headers)) {
      throw new UnauthorizedException("Invalid Flutterwave webhook signature");
    }

    // Flutterwave has one webhook URL per account, so vendor payout results
    // arrive here too.
    if (body.event === "transfer.completed") {
      return this.walletsService.applyTransferResult(
        body as FlutterwaveTransferWebhookPayload,
      );
    }

    const txRef = body.data?.tx_ref;
    if (!txRef) {
      return { received: true };
    }

    await this.applyFlutterwaveResult(txRef, body);

    return { received: true };
  }

  private async applyFlutterwaveResult(txRef: string, rawPayload: unknown) {
    const verification = await this.flutterwave.verifyByReference(txRef);
    await this.markPaymentResult(
      txRef,
      verification.status === "successful" || verification.status === "failed"
        ? verification.status
        : "pending",
      verification.amount,
      verification.currency,
      rawPayload,
    );
  }

  /**
   * Asks Flutterwave for a payment's result directly, so an order is still
   * confirmed when its webhook is late or never arrives. Never throws: the
   * callers are a landing page and a status check.
   */
  async reconcile(reference: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { providerReference: reference },
    });
    if (
      payment?.provider !== PaymentProvider.FLUTTERWAVE ||
      payment.status === PaymentStatus.SUCCESSFUL
    ) {
      return;
    }
    await this.applyFlutterwaveResult(reference, { source: "reconcile" }).catch(
      (error) => this.logger.warn(`Could not reconcile ${reference}: ${error}`),
    );
  }

  async handleOpayWebhook(body: OpayWebhookBody) {
    if (!(await this.opay.verifyCallbackSignature(body.payload, body.sha512))) {
      throw new UnauthorizedException("Invalid Opay webhook signature");
    }

    const reference = body.payload.reference;
    const outcome: PaymentOutcome =
      body.payload.status === "SUCCESS"
        ? "successful"
        : ["FAIL", "CLOSE"].includes(body.payload.status)
          ? "failed"
          : "pending";
    await this.markPaymentResult(
      reference,
      outcome,
      Number(body.payload.amount) / 100,
      body.payload.currency,
      body,
    );

    return { received: true };
  }

  private async markPaymentResult(
    providerReference: string,
    outcome: PaymentOutcome,
    amount: number,
    currency: string,
    rawPayload: unknown,
  ) {
    const payment = await this.prisma.payment.findUnique({
      where: { providerReference },
    });
    if (!payment) {
      this.logger.warn(
        `Received webhook for unknown payment reference ${providerReference}`,
      );
      return;
    }
    if (outcome === "pending" || payment.status === PaymentStatus.SUCCESSFUL) {
      return; // idempotent: already processed
    }

    const amountMatches = Math.abs(Number(payment.amount) - amount) < 0.01;
    const currencyMatches = payment.currency === currency;

    if (outcome === "failed" || !amountMatches || !currencyMatches) {
      if (outcome === "successful") {
        this.logger.error(
          `Payment ${providerReference} succeeded for ${amount} ${currency}, expected ${payment.amount.toString()} ${payment.currency}`,
        );
      }
      // Only this attempt failed. The order stays PENDING_PAYMENT so the
      // buyer can try again, and one already paid another way is untouched.
      await this.prisma.payment.updateMany({
        where: { id: payment.id, status: { not: PaymentStatus.SUCCESSFUL } },
        data: {
          status: PaymentStatus.FAILED,
          rawWebhookPayload: rawPayload as Prisma.InputJsonValue,
        },
      });
      return;
    }

    // Each step only applies from the state it expects, so the same result
    // arriving twice (webhook + reconcile, or a gateway retry) counts once.
    const result = await this.prisma.$transaction(
      async (tx) => {
        const claimed = await tx.payment.updateMany({
          where: { id: payment.id, status: { not: PaymentStatus.SUCCESSFUL } },
          data: {
            status: PaymentStatus.SUCCESSFUL,
            rawWebhookPayload: rawPayload as Prisma.InputJsonValue,
          },
        });
        if (claimed.count === 0) return "already-processed";
        const paid = await tx.order.updateMany({
          where: {
            id: payment.orderId,
            status: { in: [OrderStatus.PENDING_PAYMENT, OrderStatus.FAILED] },
          },
          data: { status: OrderStatus.PAID },
        });
        if (paid.count === 0) return "paid-twice";
        await tx.vendorOrder.updateMany({
          where: { orderId: payment.orderId, status: VendorOrderStatus.PENDING },
          data: { status: VendorOrderStatus.ACCEPTED },
        });
        return "confirmed";
      },
      { maxWait: 10000, timeout: 15000 },
    );
    if (result === "paid-twice") {
      this.logger.error(
        `Order ${payment.orderId} was already paid; payment ${providerReference} needs a refund`,
      );
    }
    if (result !== "confirmed") return;

    // Best-effort, outside the transaction above: a failure here shouldn't
    // fail the payment webhook response the provider is waiting on.
    await this.creditReferralBonusIfFirstOrder(payment.orderId).catch((error) =>
      this.logger.error("Referral bonus crediting failed", error),
    );
    await this.notifyOrderConfirmed(payment.orderId).catch((error) =>
      this.logger.error("Order-confirmed notification failed", error),
    );
  }

  /**
   * Fires once an order is confirmed — either a real gateway payment
   * succeeded (markPaymentResult) or "pay on delivery" was selected
   * (initiateCod). Same three actions either way: an in-app notification
   * for the buyer, a broadcast notification for every admin, and an email
   * to the buyer — all best-effort, never allowed to fail the payment flow
   * they're attached to (see both call sites).
   */
  private async notifyOrderConfirmed(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        buyer: true,
        address: true,
        vendorOrders: { include: { items: true } },
      },
    });
    if (!order) {
      return;
    }

    const orderNumber = order.id.slice(0, 8).toUpperCase();
    const buyerName = `${order.buyer.firstName} ${order.buyer.lastName}`;
    const amount = `${order.currency} ${Number(order.totalAmount).toLocaleString()}`;

    const buyerMessage =
      "Your order is confirmed and will be delivered within a few hours. " +
      "A rider will call you shortly to confirm your delivery location.";

    await this.notificationsService.create(
      order.buyerId,
      NotificationType.ORDER_CONFIRMED,
      "Order confirmed",
      buyerMessage,
      order.id,
    );

    await this.notificationsService.createAdminBroadcast(
      NotificationType.NEW_ORDER,
      "New order paid",
      `Order #${orderNumber} (${amount}) from ${buyerName} was just confirmed.`,
      order.id,
    );

    const items = order.vendorOrders.flatMap((vo) => vo.items);
    const subtotal = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
    const money = (n: number) => `${order.currency} ${n.toLocaleString()}`;
    const orderDate = order.createdAt.toLocaleString("en-NG", {
      dateStyle: "medium",
      timeStyle: "short",
    });

    const itemRowsText = items
      .map((item) => `  ${item.quantity} x ${item.title} — ${money(Number(item.price) * item.quantity)}`)
      .join("\n");
    const itemRowsHtml = items
      .map(
        (item) => `<tr>
          <td style="padding:6px 0;">${escapeHtml(item.title)}</td>
          <td style="padding:6px 0;text-align:center;">${item.quantity}</td>
          <td style="padding:6px 0;text-align:right;">${money(Number(item.price) * item.quantity)}</td>
        </tr>`,
      )
      .join("");

    await this.emailService.send({
      to: order.buyer.email,
      subject: `Receipt — order #${orderNumber} confirmed`,
      text:
        `Hi ${order.buyer.firstName},\n\n` +
        `${buyerMessage}\n\n` +
        `RECEIPT — Order #${orderNumber}\n` +
        `Date: ${orderDate}\n` +
        `Payment: ${order.paymentProvider ?? "N/A"}\n\n` +
        `${itemRowsText}\n\n` +
        `Subtotal: ${money(subtotal)}\n` +
        `Delivery fee: ${money(Number(order.deliveryFee))}\n` +
        `Total: ${amount}\n\n` +
        `Delivering to:\n${order.address.label} — ${order.address.line1}, ${order.address.city}, ${order.address.state}\n\n` +
        `— Ikaystores`,
      html:
        `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;">` +
        `<p>Hi ${escapeHtml(order.buyer.firstName)},</p>` +
        `<p>${buyerMessage}</p>` +
        `<h3 style="margin-bottom:4px;">Receipt — Order #${orderNumber}</h3>` +
        `<p style="color:#666;font-size:13px;margin-top:0;">${orderDate} &middot; Paid via ${order.paymentProvider ?? "N/A"}</p>` +
        `<table style="width:100%;border-collapse:collapse;border-top:1px solid #ddd;border-bottom:1px solid #ddd;">` +
        `<thead><tr style="color:#666;font-size:12px;text-align:left;">` +
        `<th style="padding:6px 0;">Item</th><th style="text-align:center;">Qty</th><th style="text-align:right;">Amount</th>` +
        `</tr></thead><tbody>${itemRowsHtml}</tbody></table>` +
        `<table style="width:100%;margin-top:8px;">` +
        `<tr><td>Subtotal</td><td style="text-align:right;">${money(subtotal)}</td></tr>` +
        `<tr><td>Delivery fee</td><td style="text-align:right;">${money(Number(order.deliveryFee))}</td></tr>` +
        `<tr><td style="font-weight:bold;padding-top:6px;">Total</td><td style="text-align:right;font-weight:bold;padding-top:6px;">${amount}</td></tr>` +
        `</table>` +
        `<p style="margin-top:16px;"><strong>Delivering to:</strong><br/>${escapeHtml(`${order.address.label} — ${order.address.line1}, ${order.address.city}, ${order.address.state}`)}</p>` +
        `<p>— Ikaystores</p>` +
        `</div>`,
    });
  }

  /**
   * Credits the referrer's buyer wallet the first (and only the first) time
   * a referred buyer's order is successfully paid — counting PAID-or-later
   * orders rather than gating on delivery, since delivery depends on vendor
   * action across potentially multiple vendor orders and a referral reward
   * should land close to the purchase, not be held hostage to fulfillment.
   */
  private async creditReferralBonusIfFirstOrder(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { buyer: true },
    });
    if (!order?.buyer.referredById) {
      return;
    }

    const paidOrderCount = await this.prisma.order.count({
      where: {
        buyerId: order.buyerId,
        status: { in: [OrderStatus.PAID, OrderStatus.FULFILLING, OrderStatus.COMPLETED] },
      },
    });
    if (paidOrderCount !== 1) {
      return; // not their first successful order
    }

    const settings = await this.prisma.appSettings.findFirst();
    const bonusAmount = Number(settings?.referralBonusAmount ?? 500);
    if (bonusAmount <= 0) {
      return;
    }

    await this.walletsService.creditBuyerWallet(
      order.buyer.referredById,
      bonusAmount,
      `Referral bonus — ${order.buyer.firstName} ${order.buyer.lastName}'s first order`,
    );
  }

  async verifyByReference(userId: string, reference: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { providerReference: reference },
      include: { order: true },
    });
    if (!payment || payment.order.buyerId !== userId) {
      throw new NotFoundException("Payment not found");
    }
    if (payment.status === PaymentStatus.SUCCESSFUL) {
      return { status: payment.status, orderStatus: payment.order.status };
    }
    await this.reconcile(reference);
    const latest = await this.prisma.payment.findUniqueOrThrow({
      where: { id: payment.id },
      include: { order: true },
    });
    return { status: latest.status, orderStatus: latest.order.status };
  }
}
