import { PaymentsService } from "./payments.service";

describe("PaymentsService Flutterwave webhook", () => {
  const db = {
    payment: { findUnique: jest.fn(), updateMany: jest.fn() },
    order: { findUnique: jest.fn(), updateMany: jest.fn() },
    vendorOrder: { updateMany: jest.fn() },
  };
  const flutterwave = {
    verifyWebhook: jest.fn(),
    verifyByReference: jest.fn(),
  };
  const wallets = { applyTransferResult: jest.fn() };
  let service: PaymentsService;

  const send = (event = "charge.completed") =>
    service.handleFlutterwaveWebhook(
      Buffer.from("{}"),
      { secretHash: "x" },
      { event, data: { tx_ref: "ref" } },
    );
  const gatewaySays = (status: string, amount = 1000) =>
    flutterwave.verifyByReference.mockResolvedValue({
      status,
      amount,
      currency: "NGN",
    });

  beforeEach(() => {
    jest.resetAllMocks();
    flutterwave.verifyWebhook.mockReturnValue(true);
    db.payment.findUnique.mockResolvedValue({
      id: "pay",
      orderId: "o1",
      amount: 1000,
      currency: "NGN",
      status: "INITIATED",
    });
    db.payment.updateMany.mockResolvedValue({ count: 1 });
    db.order.updateMany.mockResolvedValue({ count: 1 });
    const unused = {} as never;
    service = new PaymentsService(
      {
        ...db,
        $transaction: (run: (tx: typeof db) => unknown) => run(db),
      } as never,
      unused,
      flutterwave as never,
      unused,
      unused,
      unused,
      wallets as never,
    );
  });

  it("marks the order paid on success", async () => {
    gatewaySays("successful");
    await send();
    expect(db.order.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "PAID" } }),
    );
  });

  it("accepts nothing for a still-pending payment", async () => {
    gatewaySays("pending");
    await send();
    expect(db.payment.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    ["a declined card", "failed", 1000],
    ["the wrong amount", "successful", 1],
  ])("leaves the order payable after %s", async (_, status, amount) => {
    gatewaySays(status, amount);
    await send();
    expect(db.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "FAILED" }) as unknown,
      }),
    );
    expect(db.order.updateMany).not.toHaveBeenCalled();
  });

  it("passes vendor payout results to wallets", async () => {
    await send("transfer.completed");
    expect(wallets.applyTransferResult).toHaveBeenCalled();
    expect(flutterwave.verifyByReference).not.toHaveBeenCalled();
  });
});
