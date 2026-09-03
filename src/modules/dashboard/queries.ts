import type { Prisma, TransactionStatus, TransactionType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { calculateUnpaidTotal } from "@/modules/transactions/payment";

export function monthRange(month?: string) {
  const nowBangkok = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const fallback = `${nowBangkok.getUTCFullYear()}-${String(nowBangkok.getUTCMonth() + 1).padStart(2, "0")}`;
  const selected = /^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? "") ? month! : fallback;
  const [year, monthNumber] = selected.split("-").map(Number);
  return {
    selected,
    start: new Date(Date.UTC(year, monthNumber - 1, 1)),
    end: new Date(Date.UTC(year, monthNumber, 1)),
  };
}

const transactionInclude = {
  category: true,
  merchant: true,
  account: true,
  rawEvent: true,
  postings: { include: { ledgerAccount: true } },
} satisfies Prisma.TransactionInclude;

export async function getDashboardSummary(month?: string) {
  const range = monthRange(month);
  const transactions = await prisma.transaction.findMany({
    where: {
      occurredOn: { gte: range.start, lt: range.end },
      status: { not: "IGNORED" },
    },
    include: transactionInclude,
    orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }],
  });

  let grossMinor = 0;
  let cancellationsMinor = 0;
  const categoryTotals = new Map<string, { name: string; color: string; amountMinor: number }>();

  for (const transaction of transactions) {
    const expensePosting = transaction.postings.find((posting) => posting.ledgerAccount.type === "EXPENSE");
    if (!expensePosting) continue;
    const effect = expensePosting.side === "DEBIT" ? expensePosting.amountMinor : -expensePosting.amountMinor;
    if (transaction.type === "PURCHASE") grossMinor += effect;
    else cancellationsMinor += Math.abs(effect);
    const current = categoryTotals.get(transaction.categoryId) ?? {
      name: transaction.category.name,
      color: transaction.category.color,
      amountMinor: 0,
    };
    current.amountMinor += effect;
    categoryTotals.set(transaction.categoryId, current);
  }

  return {
    range,
    grossMinor,
    cancellationsMinor,
    netMinor: grossMinor - cancellationsMinor,
    provisionalCount: transactions.filter((transaction) => transaction.status === "PROVISIONAL").length,
    transactionCount: transactions.length,
    recent: transactions.slice(0, 6),
    categories: [...categoryTotals.values()].sort((a, b) => b.amountMinor - a.amountMinor),
  };
}

export async function getUnpaidSummary() {
  const transactions = await prisma.transaction.findMany({
    where: {
      paidAt: null,
      status: { not: "IGNORED" },
    },
    select: { type: true, amountMinor: true },
  });

  return {
    count: transactions.length,
    totalMinor: calculateUnpaidTotal(transactions),
  };
}

export async function getTransactions(filters: {
  month?: string;
  type?: string;
  status?: string;
  category?: string;
}) {
  const range = monthRange(filters.month);
  const where: Prisma.TransactionWhereInput = {
    occurredOn: { gte: range.start, lt: range.end },
  };
  if (["PURCHASE", "CANCELLATION"].includes(filters.type ?? "")) {
    where.type = filters.type as TransactionType;
  }
  if (["PROVISIONAL", "CONFIRMED", "IGNORED"].includes(filters.status ?? "")) {
    where.status = filters.status as TransactionStatus;
  }
  if (filters.category) where.categoryId = filters.category;

  const [transactions, categories] = await Promise.all([
    prisma.transaction.findMany({ where, include: transactionInclude, orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }] }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
  ]);
  return { range, transactions, categories };
}

export async function getTransaction(id: string) {
  return prisma.transaction.findUnique({
    where: { id },
    include: {
      ...transactionInclude,
      reviewItems: { orderBy: { createdAt: "desc" } },
      appliedRule: true,
    },
  });
}

export async function getOpenReviews() {
  return prisma.reviewItem.findMany({
    where: { status: "OPEN" },
    include: { rawEvent: true, transaction: { include: { merchant: true, category: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function getRules() {
  return prisma.merchantRule.findMany({
    include: { merchant: true, defaultCategory: true },
    orderBy: { updatedAt: "desc" },
  });
}
