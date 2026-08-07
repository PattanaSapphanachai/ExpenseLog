import { describe, expect, it } from "vitest";
import { moneyToMinor, normalizeAlertText, normalizeMerchantKey } from "./normalize";

describe("UOB normalization", () => {
  it("normalizes Unicode spaces without changing stored source", () => {
    const raw = "THB 332.00\r\n  @WWW.GRAB.COM";
    expect(normalizeAlertText(raw)).toBe("THB 332.00\n@WWW.GRAB.COM");
    expect(raw).toContain(" ");
  });

  it("normalizes exact merchant keys", () => {
    expect(normalizeMerchantKey("  @www.grab.com ")).toBe("WWW.GRAB.COM");
    expect(normalizeMerchantKey("WWW.GRAB.COM.BRANCH")).not.toBe("WWW.GRAB.COM");
  });

  it("uses integer minor units", () => {
    expect(moneyToMinor("106,937.00")).toBe(10_693_700);
    expect(moneyToMinor("12.3")).toBe(1_230);
    expect(moneyToMinor("12.345")).toBeNull();
  });
});
