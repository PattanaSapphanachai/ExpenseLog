import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.githubId || session.user.githubId !== process.env.GITHUB_ALLOWED_USER_ID) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const [transactions, rawEvents, rules, categories, accounts] = await Promise.all([
    prisma.transaction.findMany({ include: { merchant: true, category: true, postings: { include: { ledgerAccount: true } } }, orderBy: { occurredOn: "asc" } }),
    prisma.rawEvent.findMany({ orderBy: { receivedAt: "asc" } }),
    prisma.merchantRule.findMany({ include: { merchant: true, defaultCategory: true } }),
    prisma.category.findMany(),
    prisma.account.findMany(),
  ]);
  return new Response(JSON.stringify({ exportedAt: new Date().toISOString(), accounts, categories, rules, transactions, rawEvents }, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="inoutcome-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
