"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { retryReview } from "@/modules/line/retry";
import { normalizeMerchantKey } from "@/modules/uob/normalize";
import { ensureExpenseLedgerAccount } from "@/modules/ledger/service";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.githubId || session.user.githubId !== process.env.GITHUB_ALLOWED_USER_ID) {
    throw new Error("Unauthorized");
  }
  return session;
}

function optionalString(value: FormDataEntryValue | null, max: number) {
  const normalized = String(value ?? "").trim();
  return normalized ? normalized.slice(0, max) : null;
}

export async function updateTransactionAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const categoryId = String(formData.get("categoryId") ?? "");
  const status = String(formData.get("status") ?? "PROVISIONAL");
  const note = optionalString(formData.get("note"), 300);
  if (!id || !["PROVISIONAL", "CONFIRMED", "IGNORED"].includes(status)) throw new Error("Invalid transaction update");

  await prisma.$transaction(async (db) => {
    const transaction = await db.transaction.findUnique({ where: { id } });
    if (!transaction) throw new Error("Transaction not found");
    let newCategoryId = transaction.categoryId;
    if (categoryId) {
      const category = await db.category.findUnique({ where: { id: categoryId } });
      if (!category) throw new Error("Category not found");
      const expenseAccount = await ensureExpenseLedgerAccount(db, category);
      newCategoryId = category.id;
      await db.ledgerPosting.updateMany({
        where: { transactionId: id, ledgerAccount: { type: "EXPENSE" } },
        data: { ledgerAccountId: expenseAccount.id },
      });
    }
    await db.transaction.update({
      where: { id },
      data: { categoryId: newCategoryId, status: status as "PROVISIONAL" | "CONFIRMED" | "IGNORED", note },
    });
    if (status === "CONFIRMED" || status === "IGNORED") {
      await db.reviewItem.updateMany({
        where: { transactionId: id, status: "OPEN" },
        data: { status: status === "CONFIRMED" ? "RESOLVED" : "DISMISSED", resolvedAt: new Date() },
      });
    }
  });
  revalidatePath("/");
  revalidatePath("/transactions");
  revalidatePath(`/transactions/${id}`);
}

export async function setTransactionPaymentAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const paid = String(formData.get("paid") ?? "") === "true";
  if (!id) throw new Error("Invalid transaction payment update");

  await prisma.transaction.update({
    where: { id },
    data: { paidAt: paid ? new Date() : null },
  });
  revalidatePath("/");
  revalidatePath("/transactions");
  revalidatePath(`/transactions/${id}`);
}

export async function markAllTransactionsPaidAction() {
  await requireAdmin();
  const paidAt = new Date();
  await prisma.transaction.updateMany({
    where: { paidAt: null, createdAt: { lte: paidAt } },
    data: { paidAt },
  });
  revalidatePath("/");
  revalidatePath("/transactions");
}

export async function saveMerchantRuleAction(formData: FormData) {
  await requireAdmin();
  const transactionId = String(formData.get("transactionId") ?? "");
  const displayName = optionalString(formData.get("displayName"), 80);
  const categoryId = optionalString(formData.get("defaultCategoryId"), 64);
  const defaultNote = optionalString(formData.get("defaultNote"), 200);
  if (!transactionId || !displayName) throw new Error("Merchant alias is required");

  await prisma.$transaction(async (db) => {
    const transaction = await db.transaction.findUnique({ where: { id: transactionId } });
    if (!transaction) throw new Error("Transaction not found");
    const category = categoryId ? await db.category.findUnique({ where: { id: categoryId } }) : null;
    if (categoryId && !category) throw new Error("Category not found");

    const merchant = await db.merchant.create({
      data: {
        canonicalKey: `ALIAS:${normalizeMerchantKey(displayName)}:${randomUUID()}`,
        displayName,
      },
    });
    const rule = await db.merchantRule.upsert({
      where: { matchKey: transaction.merchantKey },
      update: { merchantId: merchant.id, defaultCategoryId: category?.id ?? null, defaultNote, enabled: true },
      create: {
        matchKey: transaction.merchantKey,
        merchantId: merchant.id,
        defaultCategoryId: category?.id,
        defaultNote,
      },
    });

    if (category) {
      const expenseAccount = await ensureExpenseLedgerAccount(db, category);
      await db.ledgerPosting.updateMany({
        where: { transactionId, ledgerAccount: { type: "EXPENSE" } },
        data: { ledgerAccountId: expenseAccount.id },
      });
    }
    await db.transaction.update({
      where: { id: transactionId },
      data: {
        merchantId: merchant.id,
        categoryId: category?.id ?? transaction.categoryId,
        note: defaultNote ?? transaction.note,
        appliedRuleId: rule.id,
      },
    });
  });

  revalidatePath("/");
  revalidatePath("/transactions");
  revalidatePath(`/transactions/${transactionId}`);
  revalidatePath("/rules");
}

export async function toggleRuleAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const enabled = String(formData.get("enabled")) === "true";
  await prisma.merchantRule.update({ where: { id }, data: { enabled } });
  revalidatePath("/rules");
}

export async function retryReviewAction(_previous: string, formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  let result;
  try {
    result = await prisma.$transaction((db) => retryReview(db, id));
  } catch {
    return "Could not save the transaction. Refresh the queue and try again.";
  }
  if (result.error) return result.error;
  revalidatePath("/");
  revalidatePath("/transactions");
  revalidatePath("/reviews");
  redirect(`/transactions/${result.transactionId}`);
}

export async function resolveReviewAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  await prisma.reviewItem.updateMany({ where: { id, status: "OPEN" }, data: { status: "DISMISSED", resolvedAt: new Date() } });
  revalidatePath("/reviews");
}

export async function deleteFinancialDataAction(formData: FormData) {
  const session = await requireAdmin();
  const confirmation = String(formData.get("confirmation") ?? "");
  if (confirmation !== "DELETE ALL DATA") redirect("/settings?error=confirmation");
  if (Date.now() - session.user.authenticatedAt > 5 * 60 * 1000) redirect("/settings?error=reauth");

  await prisma.$transaction(async (db) => {
    await db.merchantRule.deleteMany();
    await db.webhookDelivery.deleteMany();
    await db.merchant.deleteMany();
    await db.account.deleteMany();
  });
  revalidatePath("/");
  redirect("/settings?deleted=1");
}

export async function signOutAction() {
  await signOut({ redirectTo: "/signin" });
}
