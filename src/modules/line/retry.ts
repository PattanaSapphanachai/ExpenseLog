import type { Prisma } from "@prisma/client";
import { createTransactionFromParsed } from "@/modules/transactions/create";
import { parseUobAlert } from "@/modules/uob/parser";
import { hashText, normalizeAlertText } from "@/modules/uob/normalize";

export async function retryReview(db: Prisma.TransactionClient, id: string) {
  const review = await db.reviewItem.findFirst({
    where: { id, status: "OPEN", transactionId: null },
    include: { rawEvent: true },
  });
  const event = review?.rawEvent;
  if (!event?.rawText || !["UNRECOGNIZED", "CONFLICT"].includes(event.parseStatus)) {
    return { error: "This review is no longer available for retry." };
  }
  const parsed = parseUobAlert(event.rawText, event.receivedAt);
  if (!parsed.ok) return { error: parsed.details };

  // Match the webhook's dedupe key even when the inferred year changes.
  const normalizedTextHash = hashText(normalizeAlertText(event.rawText));
  const year = parsed.value.occurredOn.getUTCFullYear();
  const contentDedupeKey = hashText(`${event.sourceUserHash}|${normalizedTextHash}|${year}`);
  const existing = await db.rawEvent.findUnique({ where: { contentDedupeKey }, select: { id: true } });
  if (existing && existing.id !== event.id) return { error: "Another alert already has this content. Check Transactions before dismissing." };

  // Claim the open review before posting. The caller rolls back all writes together.
  const claimed = await db.reviewItem.updateMany({
    where: { id, status: "OPEN", transactionId: null },
    data: { status: "RESOLVED", resolvedAt: new Date() },
  });
  if (!claimed.count) return { error: "This review was already handled." };
  await db.rawEvent.update({
    where: { id: event.id },
    data: { parseStatus: "PARSED", parseError: null, normalizedTextHash, contentDedupeKey },
  });
  const transaction = await createTransactionFromParsed(db, event.id, parsed.value);
  await db.reviewItem.update({ where: { id }, data: { transactionId: transaction.id } });
  return { transactionId: transaction.id };
}
