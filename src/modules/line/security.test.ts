import { describe, expect, it } from "vitest";
import { createPostbackData, lineSignature, validateLineSignature, verifyPostbackData } from "./security";

describe("LINE security", () => {
  it("validates only the exact raw request body", () => {
    const secret = "synthetic-test-secret";
    const body = '{"destination":"test","events":[]}';
    const signature = lineSignature(body, secret);
    expect(validateLineSignature(body, signature, secret)).toBe(true);
    expect(validateLineSignature(`${body}\n`, signature, secret)).toBe(false);
    expect(validateLineSignature(body, null, secret)).toBe(false);
  });

  it("rejects tampered postback actions", () => {
    const data = createPostbackData("confirm", "tx_123", "postback-secret");
    expect(verifyPostbackData(data, "postback-secret")).toEqual({ action: "confirm", transactionId: "tx_123", extra: undefined });
    expect(verifyPostbackData(data.replace("confirm", "ignore"), "postback-secret")).toBeNull();
  });
});
