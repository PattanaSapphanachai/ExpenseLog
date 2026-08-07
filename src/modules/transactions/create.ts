import type { Prisma } from "@prisma/client";
import { env } from "@/lib/env";
import { ensureExpenseLedgerAccount, ensureLiabilityLedgerAccount, postingSides } from "@/modules/ledger/service";
import type { ParsedUobTransaction } from "@/modules/uob/types";

const UNCATEGORIZED = {
  slug: "uncategorized",
  name: "Uncategorized",
  color: "#a5a7a6",
};

export async function createTransactionFromParsed(
  db: Prisma.TransactionClient,
  rawEventId: string,
  parsed: ParsedUobTransaction,
) {
  const account = await db.account.upsert({
    where: { cardLast4: parsed.cardLast4 },
    update: {},
    create: {
      name: `UOB •••• ${parsed.cardLast4}`,
      cardLast4: parsed.cardLast4,
      currency: parsed.currency,
    },
  });

  const fallbackCategory = await db.category.upsert({
    where: { slug: UNCATEGORIZED.slug },
    update: {},
    create: { ...UNCATEGORIZED, isSystem: true },
  });

  const rule = await db.merchantRule.findUnique({
    where: { matchKey: parsed.merchantKey },
    include: { merchant: true, defaultCategory: true },
  });
  const appliedRule = rule?.enabled ? rule : null;

  const merchant = appliedRule
    ? appliedRule.merchant
    : await db.merchant.upsert({
        where: { canonicalKey: parsed.merchantKey },
        update: {},
        create: { canonicalKey: parsed.merchantKey, displayName: parsed.merchantRaw },
      });
  const category = appliedRule?.defaultCategory ?? fallbackCategory;

  const [expenseAccount, liabilityAccount] = await Promise.all([
    ensureExpenseLedgerAccount(db, category),
    ensureLiabilityLedgerAccount(db, account),
  ]);
  const sides = postingSides(parsed.kind);

  const transaction = await db.transaction.create({
    data: {
      rawEventId,
      accountId: account.id,
      type: parsed.kind,
      amountMinor: parsed.amountMinor,
      currency: parsed.currency,
      occurredOn: parsed.occurredOn,
      dateYearInferred: parsed.dateYearInferred,
      merchantRaw: parsed.merchantRaw,
      merchantKey: parsed.merchantKey,
      merchantId: merchant.id,
      categoryId: category.id,
      availableCreditMinor: parsed.availableCreditMinor,
      parserConfidence: parsed.confidence,
      semanticFingerprint: parsed.semanticFingerprint,
      note: appliedRule?.defaultNote,
      appliedRuleId: appliedRule?.id,
      postings: {
        create: [
          { ledgerAccountId: expenseAccount.id, side: sides.expense, amountMinor: parsed.amountMinor },
          { ledgerAccountId: liabilityAccount.id, side: sides.liability, amountMinor: parsed.amountMinor },
        ],
      },
    },
    include: { category: true, merchant: true },
  });

  if (parsed.confidence < env.PARSER_CONFIDENCE_THRESHOLD || parsed.warnings.length > 0) {
    await db.reviewItem.create({
      data: {
        rawEventId,
        transactionId: transaction.id,
        reason: "LOW_CONFIDENCE",
        details: { confidence: parsed.confidence, warnings: parsed.warnings },
      },
    });
  }

  return transaction;
}
