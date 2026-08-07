import type { Prisma, PrismaClient, TransactionType } from "@prisma/client";

type TransactionClient = Prisma.TransactionClient;
type DbClient = PrismaClient | TransactionClient;

export async function ensureExpenseLedgerAccount(
  db: DbClient,
  category: { id: string; slug: string; name: string },
) {
  return db.ledgerAccount.upsert({
    where: { code: `expense:${category.slug}` },
    update: { name: category.name, categoryId: category.id },
    create: {
      code: `expense:${category.slug}`,
      name: category.name,
      type: "EXPENSE",
      categoryId: category.id,
    },
  });
}

export async function ensureLiabilityLedgerAccount(
  db: DbClient,
  account: { id: string; cardLast4: string; name: string },
) {
  return db.ledgerAccount.upsert({
    where: { code: `liability:uob:${account.cardLast4}` },
    update: { name: account.name, accountId: account.id },
    create: {
      code: `liability:uob:${account.cardLast4}`,
      name: account.name,
      type: "LIABILITY",
      accountId: account.id,
    },
  });
}

export function postingSides(type: TransactionType | "PURCHASE" | "CANCELLATION") {
  return type === "PURCHASE"
    ? { expense: "DEBIT" as const, liability: "CREDIT" as const }
    : { expense: "CREDIT" as const, liability: "DEBIT" as const };
}

export function assertBalanced(postings: Array<{ side: "DEBIT" | "CREDIT"; amountMinor: number }>) {
  const debit = postings
    .filter((posting) => posting.side === "DEBIT")
    .reduce((sum, posting) => sum + posting.amountMinor, 0);
  const credit = postings
    .filter((posting) => posting.side === "CREDIT")
    .reduce((sum, posting) => sum + posting.amountMinor, 0);
  if (debit !== credit) throw new Error("Ledger postings are not balanced.");
}
