import { describe, expect, it } from "vitest";
import { assertBalanced, postingSides } from "./service";

describe("ledger posting rules", () => {
  it("balances a purchase", () => {
    const sides = postingSides("PURCHASE");
    expect(sides).toEqual({ expense: "DEBIT", liability: "CREDIT" });
    expect(() => assertBalanced([{ side: sides.expense, amountMinor: 33_200 }, { side: sides.liability, amountMinor: 33_200 }])).not.toThrow();
  });

  it("balances an unmatched cancellation", () => {
    const sides = postingSides("CANCELLATION");
    expect(sides).toEqual({ expense: "CREDIT", liability: "DEBIT" });
    expect(() => assertBalanced([{ side: sides.expense, amountMinor: 21_400 }, { side: sides.liability, amountMinor: 21_400 }])).not.toThrow();
  });

  it("rejects an unbalanced entry", () => {
    expect(() => assertBalanced([{ side: "DEBIT", amountMinor: 100 }, { side: "CREDIT", amountMinor: 99 }])).toThrow(/not balanced/);
  });
});
