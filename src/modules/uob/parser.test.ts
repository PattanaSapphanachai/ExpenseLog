import { describe, expect, it } from "vitest";
import { cancellationAlert, purchaseAlert } from "../../../tests/fixtures/uob-alerts";
import { inferBangkokYear } from "./date";
import { parseUobAlert } from "./parser";
import { expenseEffect } from "./format";

const receivedAt = new Date("2026-08-06T10:00:00.000Z");

describe("parseUobAlert", () => {
  it.each([
    ["MO-MO PARADISE-CPK", "1,976.7", "25/10", 197670],
    ["TMN 7-11", "144.5", "02/09", 14450],
    ["WWW.GRAB.COM", "332", "06/08", 33200],
  ] as const)("parses shortened amounts at %s", (merchant, amount, date, amountMinor) => {
    const text = purchaseAlert.replaceAll("WWW.GRAB.COM", merchant)
      .replaceAll("332.00", amount).replaceAll("06/08", date).replace(/\n+/g, " ");
    expect(parseUobAlert(text, receivedAt)).toMatchObject({
      ok: true, value: { merchantRaw: merchant, amountMinor, confidence: 1, languages: ["th", "en"] },
    });
  });

  it("handles whole-baht cancellations and rejects excess precision", () => {
    expect(parseUobAlert(cancellationAlert.replaceAll("214.00", "214"), receivedAt))
      .toMatchObject({ ok: true, value: { amountMinor: 21400, confidence: 1 } });
    expect(parseUobAlert(purchaseAlert.replaceAll("332.00", "332.123"), receivedAt).ok).toBe(false);
  });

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
