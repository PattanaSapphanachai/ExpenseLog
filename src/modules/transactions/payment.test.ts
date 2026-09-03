import { describe, expect, it } from "vitest";
import { calculateUnpaidTotal } from "./payment";

describe("credit card payment tracking", () => {
  it("nets unpaid cancellations against unpaid purchases", () => {
    expect(calculateUnpaidTotal([
      { type: "PURCHASE", amountMinor: 12_000 },
      { type: "PURCHASE", amountMinor: 5_500 },
      { type: "CANCELLATION", amountMinor: 3_000 },
    ])).toBe(14_500);
  });

  it("returns zero when no transactions are unpaid", () => {
    expect(calculateUnpaidTotal([])).toBe(0);
  });
});
