import * as crypto from "crypto";
import type { ConfigService } from "@nestjs/config";
import { FlutterwaveService } from "./flutterwave.service";

describe("FlutterwaveService.verifyWebhook", () => {
  const webhookSecret = "test-webhook-secret";

  const makeService = () => {
    const configService: Pick<ConfigService, "get"> = {
      get: jest.fn((key: string) =>
        key === "FLW_WEBHOOK_HASH" ? webhookSecret : "",
      ) as ConfigService["get"],
    };
    return new FlutterwaveService(configService as ConfigService);
  };

  it("accepts a correctly signed raw body", () => {
    const service = makeService();
    const rawBody = JSON.stringify({
      event: "charge.completed",
      data: { tx_ref: "abc" },
    });
    const signature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("base64");

    expect(service.verifyWebhook(rawBody, { signature })).toBe(true);
  });

  it("rejects a tampered body", () => {
    const service = makeService();
    const rawBody = JSON.stringify({
      event: "charge.completed",
      data: { tx_ref: "abc" },
    });
    const signature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("base64");
    const tamperedBody = JSON.stringify({
      event: "charge.completed",
      data: { tx_ref: "xyz" },
    });

    expect(service.verifyWebhook(tamperedBody, { signature })).toBe(false);
  });

  it("rejects when no signature header is present", () => {
    const service = makeService();
    expect(service.verifyWebhook("{}", {})).toBe(false);
  });

  it("accepts the v3 verif-hash header only when it equals the secret", () => {
    const service = makeService();
    expect(service.verifyWebhook("{}", { secretHash: webhookSecret })).toBe(
      true,
    );
    expect(service.verifyWebhook("{}", { secretHash: "wrong" })).toBe(false);
  });

  it("does not fall back to verif-hash when the signature is wrong", () => {
    const service = makeService();
    expect(
      service.verifyWebhook("{}", {
        signature: "wrong",
        secretHash: webhookSecret,
      }),
    ).toBe(false);
  });
});
