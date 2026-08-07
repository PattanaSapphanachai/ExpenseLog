export type UobTransactionKind = "PURCHASE" | "CANCELLATION";

export interface ParsedUobTransaction {
  kind: UobTransactionKind;
  cardLast4: string;
  merchantRaw: string;
  merchantKey: string;
  amountMinor: number;
  currency: string;
  occurredOn: Date;
  dateYearInferred: true;
  availableCreditMinor: number | null;
  confidence: number;
  semanticFingerprint: string;
  languages: Array<"th" | "en">;
  warnings: string[];
}

export type UobParseResult =
  | { ok: true; value: ParsedUobTransaction }
  | {
      ok: false;
      reason: "UNRECOGNIZED" | "CONFLICT" | "INCOMPLETE";
      details: string;
      partial?: Record<string, unknown>;
    };
