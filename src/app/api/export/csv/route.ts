import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { expenseEffect } from "@/modules/uob/format";

export const dynamic = "force-dynamic";

function csv(value: string | number | null | undefined) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.githubId || session.user.githubId !== process.env.GITHUB_ALLOWED_USER_ID) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const transactions = await prisma.transaction.findMany({
    include: { merchant: true, category: true, account: true },
    orderBy: [{ occurredOn: "asc" }, { createdAt: "asc" }],
  });
  const rows = [
    ["date", "type", "status", "payment_status", "paid_at", "expense_effect_thb", "merchant", "category", "note", "card_last4", "available_credit_thb"],
    ...transactions.map((transaction) => [
      transaction.occurredOn.toISOString().slice(0, 10),
      transaction.type,
      transaction.status,
      transaction.paidAt ? "paid" : "unpaid",
      transaction.paidAt?.toISOString() ?? null,
      (expenseEffect(transaction.type, transaction.amountMinor) / 100).toFixed(2),
      transaction.merchant.displayName,
      transaction.category.name,
      transaction.note,
      transaction.account.cardLast4,
      transaction.availableCreditMinor === null ? null : (transaction.availableCreditMinor / 100).toFixed(2),
    ]),
  ];
  return new Response(rows.map((row) => row.map(csv).join(",")).join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="inoutcome-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
