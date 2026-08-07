import { describe, expect, it } from "vitest";
import { cancellationAlert, purchaseAlert } from "../../../tests/fixtures/uob-alerts";
import { inferBangkokYear } from "./date";
import { parseUobAlert } from "./parser";
import { expenseEffect } from "./format";

const receivedAt = new Date("2026-08-06T10:00:00.000Z");

describe("parseUobAlert", () => {
  it("parses one bilingual purchase as exactly one purchase", () => {
    const result = parseUobAlert(purchaseAlert, receivedAt);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      kind: "PURCHASE",
      cardLast4: "9302",
      merchantRaw: "WWW.GRAB.COM",
      merchantKey: "WWW.GRAB.COM",
      amountMinor: 33_200,
      currency: "THB",
      availableCreditMinor: 10_693_700,
      confidence: 1,
      languages: ["th", "en"],
    });
    expect(expenseEffect(result.value.kind, result.value.amountMinor)).toBe(33_200);
  });

  it("parses one bilingual cancellation as negative spending", () => {
    const result = parseUobAlert(cancellationAlert, receivedAt);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      kind: "CANCELLATION",
      amountMinor: 21_400,
      availableCreditMinor: 10_715_100,
      confidence: 1,
    });
    expect(expenseEffect(result.value.kind, result.value.amountMinor)).toBe(-21_400);
  });

  it("produces THB 118 net spending for the supplied examples", () => {
    const purchase = parseUobAlert(purchaseAlert, receivedAt);
    const cancellation = parseUobAlert(cancellationAlert, receivedAt);
    if (!purchase.ok || !cancellation.ok) throw new Error("fixtures must parse");
    expect(
      expenseEffect(purchase.value.kind, purchase.value.amountMinor) +
      expenseEffect(cancellation.value.kind, cancellation.value.amountMinor),
    ).toBe(11_800);
  });

  it("accepts the two paragraphs in reverse order", () => {
    const reversed = purchaseAlert.split("\n\n").reverse().join("\n\n");
    const result = parseUobAlert(reversed, receivedAt);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.languages.sort()).toEqual(["en", "th"]);
  });

  it("retains conflicting bilingual amounts for review", () => {
    const result = parseUobAlert(purchaseAlert.replace("spent THB 332.00", "spent THB 333.00"), receivedAt);
    expect(result).toMatchObject({ ok: false, reason: "CONFLICT" });
  });

  it("does not parse generic payment wording", () => {
    const result = parseUobAlert("Your UOB card bill was paid THB 1,000.00", receivedAt);
    expect(result).toMatchObject({ ok: false, reason: "UNRECOGNIZED" });
  });
});

describe("inferBangkokYear", () => {
  it("chooses the previous year near New Year", () => {
    const result = inferBangkokYear(31, 12, new Date("2026-12-31T18:30:00.000Z"));
    expect(result?.toISOString()).toBe("2026-12-31T00:00:00.000Z");
  });

  it("rejects invalid calendar dates", () => {
    expect(inferBangkokYear(31, 2, receivedAt)).toBeNull();
  });
});
