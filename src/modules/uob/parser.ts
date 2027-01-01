import { hashText, moneyToMinor, normalizeAlertText, normalizeMerchantKey } from "./normalize";
import { inferBangkokYear } from "./date";
import type { UobParseResult, UobTransactionKind } from "./types";

interface ParagraphMatch {
  language: "th" | "en";
  kind: UobTransactionKind;
  cardLast4: string;
  merchantRaw: string;
  amountMinor: number;
  currency: string;
  day: number;
  month: number;
  availableCreditMinor: number | null;
}

const TH_PURCHASE = /มีการใช้บัตร\s+UOB-(?<card>\d{4})\s+@?(?<merchant>.+?)\s+(?<amount>\d+(?:,\d{3})*(?:\.\d{1,2})?)\s+(?<currency>[A-Z]{3})\s+วันที่\s+(?<day>\d{1,2})\/(?<month>\d{1,2})(?:\s+วงเงินคงเหลือใช้ได้\s+(?<credit>\d+(?:,\d{3})*(?:\.\d{1,2})?)\s+THB)?/i;
const TH_CANCEL = /มีการยกเลิกทำรายการบัตร\s+UOB-(?<card>\d{4})\s+@?(?<merchant>.+?)\s+(?<amount>\d+(?:,\d{3})*(?:\.\d{1,2})?)\s+(?<currency>[A-Z]{3})\s+วันที่\s+(?<day>\d{1,2})\/(?<month>\d{1,2})(?:\s+วงเงินคงเหลือใช้ได้\s+(?<credit>\d+(?:,\d{3})*(?:\.\d{1,2})?)\s+THB)?/i;
const EN_PURCHASE = /You have spent\s+(?<currency>[A-Z]{3})\s+(?<amount>\d+(?:,\d{3})*(?:\.\d{1,2})?)\s+using UOB card\s+\(ending UOB-(?<card>\d{4})\)\s+at\s+@?(?<merchant>.+?)\s+on\s+(?<day>\d{1,2})\/(?<month>\d{1,2})\.(?:\s+Available credit:\s+THB\s*(?<credit>\d+(?:,\d{3})*(?:\.\d{1,2})?)(?![\d.,]))?/i;
const EN_CANCEL = /Transaction of\s+(?<currency>[A-Z]{3})\s+(?<amount>\d+(?:,\d{3})*(?:\.\d{1,2})?)\s+using UOB card\s+\(ending UOB-(?<card>\d{4})\)\s+at\s+@?(?<merchant>.+?)\s+on\s+(?<day>\d{1,2})\/(?<month>\d{1,2})\s+has been cancelled\.(?:\s+Available credit:\s+THB\s*(?<credit>\d+(?:,\d{3})*(?:\.\d{1,2})?)(?![\d.,]))?/i;

function extract(
  text: string,
  expression: RegExp,
  language: "th" | "en",
  kind: UobTransactionKind,
): ParagraphMatch | null {
  const groups = expression.exec(text)?.groups;
  if (!groups) return null;
  const amountMinor = moneyToMinor(groups.amount);
  const creditMinor = groups.credit ? moneyToMinor(groups.credit) : null;
  const day = Number(groups.day);
  const month = Number(groups.month);
  if (amountMinor === null || !Number.isInteger(day) || !Number.isInteger(month)) return null;
  return {
    language,
    kind,
    cardLast4: groups.card,
    merchantRaw: groups.merchant.trim(),
    amountMinor,
    currency: groups.currency.toUpperCase(),
    day,
    month,
    availableCreditMinor: creditMinor,
  };
}

function coreKey(match: ParagraphMatch): string {
  return [
    match.kind,
    match.cardLast4,
    normalizeMerchantKey(match.merchantRaw),
    match.amountMinor,
    match.currency,
    match.day,
    match.month,
  ].join("|");
}

export function parseUobAlert(raw: string, receivedAt: Date): UobParseResult {
  const text = normalizeAlertText(raw);
  const matches = [
    extract(text, TH_PURCHASE, "th", "PURCHASE"),
    extract(text, TH_CANCEL, "th", "CANCELLATION"),
    extract(text, EN_PURCHASE, "en", "PURCHASE"),
    extract(text, EN_CANCEL, "en", "CANCELLATION"),
  ].filter((value): value is ParagraphMatch => value !== null);

  if (matches.length === 0) {
    return { ok: false, reason: "UNRECOGNIZED", details: "No supported UOB template matched." };
  }

  const distinctCore = new Set(matches.map(coreKey));
  if (distinctCore.size > 1) {
    return {
      ok: false,
      reason: "CONFLICT",
      details: "Thai and English transaction fields do not agree.",
      partial: { matches },
    };
  }

  const match = matches[0];
  const occurredOn = inferBangkokYear(match.day, match.month, receivedAt);
  if (!occurredOn) {
    return { ok: false, reason: "INCOMPLETE", details: "The alert contains an invalid date." };
  }

  const credits = matches
    .map((value) => value.availableCreditMinor)
    .filter((value): value is number => value !== null);
  const warnings: string[] = [];
  if (new Set(credits).size > 1) warnings.push("Available-credit values disagree.");
  if (credits.length === 0) warnings.push("Available credit is missing.");

  const merchantKey = normalizeMerchantKey(match.merchantRaw);
  const semanticSource = [
    match.kind,
    match.cardLast4,
    merchantKey,
    match.amountMinor,
    match.currency,
    occurredOn.toISOString().slice(0, 10),
    credits[0] ?? "missing",
  ].join("|");

  return {
    ok: true,
    value: {
      kind: match.kind,
      cardLast4: match.cardLast4,
      merchantRaw: match.merchantRaw.replace(/^@+/, ""),
      merchantKey,
      amountMinor: match.amountMinor,
      currency: match.currency,
      occurredOn,
      dateYearInferred: true,
      availableCreditMinor: credits[0] ?? null,
      confidence: matches.length >= 2 && warnings.length === 0 ? 1 : warnings.length ? 0.9 : 0.95,
      semanticFingerprint: hashText(semanticSource),
      languages: [...new Set(matches.map((value) => value.language))],
      warnings,
    },
  };
}
