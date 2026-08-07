import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { env, requireEnv } from "@/lib/env";
import { hashText, normalizeAlertText } from "@/modules/uob/normalize";
import { parseUobAlert } from "@/modules/uob/parser";
import { createTransactionFromParsed } from "@/modules/transactions/create";
import { ensureExpenseLedgerAccount } from "@/modules/ledger/service";
import { buildReplyMessages, type ProcessedEventResult } from "./messages";
import { createPostbackData, validateLineSignature, verifyPostbackData } from "./security";
import { sendLineReply } from "./reply";
import type { LineEvent, LineMessageEvent, LinePostbackEvent, LineTextMessage, LineWebhookBody } from "./types";

export interface WebhookResponse {
  status: number;
  body: { ok: boolean; processed?: number; error?: string };
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function eventTimestamp(event: LineEvent, fallback: Date) {
  return typeof event.timestamp === "number" ? new Date(event.timestamp) : fallback;
}

function eventId(event: LineEvent, bodyHash: string, index: number): string {
  return event.webhookEventId || `${bodyHash}:${index}`;
}

function eventUserId(event: LineEvent): string | undefined {
  return event.source?.userId;
}

function isTextEvent(event: LineEvent): event is LineMessageEvent & { message: { type: "text"; text: string } } {
  const message = (event as LineMessageEvent).message;
  return event.type === "message" && message?.type === "text" && typeof message.text === "string";
}

function isPostbackEvent(event: LineEvent): event is LinePostbackEvent {
  const postback = (event as LinePostbackEvent).postback;
  return event.type === "postback" && typeof postback?.data === "string";
}

async function resultFromExisting(webhookEventId: string): Promise<ProcessedEventResult> {
  const existing = await prisma.rawEvent.findUnique({
    where: { webhookEventId },
    include: { transaction: { include: { merchant: true, category: true } } },
  });
  if (existing?.transaction) {
    return {
      status: "recorded",
      transaction: {
        id: existing.transaction.id,
        type: existing.transaction.type,
        amountMinor: existing.transaction.amountMinor,
        merchant: existing.transaction.merchant.displayName,
        category: existing.transaction.category.name,
        occurredOn: existing.transaction.occurredOn,
      },
    };
  }
  if (existing?.parseStatus === "DUPLICATE") {
    return { status: "duplicate", message: "This alert was already recorded." };
  }
  return { status: "review", message: "This event is already retained for review." };
}

async function processPostback(
  rawEventId: string,
  sourceUserHash: string,
  event: LinePostbackEvent,
): Promise<ProcessedEventResult> {
  const decoded = verifyPostbackData(event.postback.data, requireEnv("POSTBACK_HMAC_SECRET"));
  if (!decoded) {
    await prisma.rawEvent.update({ where: { id: rawEventId }, data: { parseStatus: "FAILED", parseError: "Invalid postback signature." } });
    return { status: "failed", message: "That action is invalid or expired." };
  }

  const transaction = await prisma.transaction.findFirst({
    where: { id: decoded.transactionId, rawEvent: { sourceUserHash } },
    include: { category: true },
  });
  if (!transaction) {
    await prisma.rawEvent.update({ where: { id: rawEventId }, data: { parseStatus: "FAILED", parseError: "Transaction not found for postback." } });
    return { status: "failed", message: "That transaction is unavailable." };
  }

  if (decoded.action === "choose-category") {
    const categories = await prisma.category.findMany({ orderBy: { name: "asc" }, take: 10 });
    const secret = requireEnv("POSTBACK_HMAC_SECRET");
    const reply: LineTextMessage = {
      type: "text",
      text: "Choose a category:",
      quickReply: {
        items: categories.map((category) => ({
          type: "action" as const,
          action: {
            type: "postback" as const,
            label: category.name.slice(0, 20),
            data: createPostbackData("set-category", transaction.id, secret, category.id),
            displayText: `Set category to ${category.name}`,
          },
        })),
      },
    };
    await prisma.rawEvent.update({ where: { id: rawEventId }, data: { parseStatus: "PARSED" } });
    return { status: "updated", reply };
  }

  if (decoded.action === "set-category" && decoded.extra) {
    const category = await prisma.category.findUnique({ where: { id: decoded.extra } });
    if (!category) return { status: "failed", message: "That category no longer exists." };
    await prisma.$transaction(async (db) => {
      const expenseAccount = await ensureExpenseLedgerAccount(db, category);
      await db.transaction.update({ where: { id: transaction.id }, data: { categoryId: category.id } });
      await db.ledgerPosting.updateMany({
        where: { transactionId: transaction.id, ledgerAccount: { type: "EXPENSE" } },
        data: { ledgerAccountId: expenseAccount.id },
      });
      await db.reviewItem.updateMany({
        where: { transactionId: transaction.id, status: "OPEN" },
        data: { status: "RESOLVED", resolvedAt: new Date() },
      });
    });
    await prisma.rawEvent.update({ where: { id: rawEventId }, data: { parseStatus: "PARSED" } });
    return { status: "updated", message: `Category changed to ${category.name}.` };
  }

  if (decoded.action === "confirm" || decoded.action === "ignore") {
    const status = decoded.action === "confirm" ? "CONFIRMED" : "IGNORED";
    await prisma.$transaction([
      prisma.transaction.update({ where: { id: transaction.id }, data: { status } }),
      prisma.reviewItem.updateMany({
        where: { transactionId: transaction.id, status: "OPEN" },
        data: { status: decoded.action === "confirm" ? "RESOLVED" : "DISMISSED", resolvedAt: new Date() },
      }),
      prisma.rawEvent.update({ where: { id: rawEventId }, data: { parseStatus: "PARSED" } }),
    ]);
    return { status: "updated", message: decoded.action === "confirm" ? "Transaction confirmed." : "Transaction ignored." };
  }

  await prisma.rawEvent.update({ where: { id: rawEventId }, data: { parseStatus: "FAILED", parseError: "Unsupported postback action." } });
  return { status: "failed", message: "That action is not supported." };
}

async function processEvent(
  deliveryId: string,
  event: LineEvent,
  webhookEventId: string,
  receivedAt: Date,
): Promise<ProcessedEventResult> {
  const userId = eventUserId(event);
  const allowedUser = requireEnv("LINE_ALLOWED_USER_ID");
  if (!userId || userId !== allowedUser) {
    return { status: "unsupported", message: "Unauthorized event ignored." };
  }

  const sourceUserHash = hashText(userId);
  const rawText = isTextEvent(event) ? event.message.text : null;
  let rawEvent;
  try {
    rawEvent = await prisma.rawEvent.create({
      data: {
        deliveryId,
        webhookEventId,
        eventType: event.type,
        rawPayload: event as unknown as Prisma.InputJsonValue,
        rawText,
        sourceUserHash,
        receivedAt,
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) return resultFromExisting(webhookEventId);
    throw error;
  }

  try {
    if (isPostbackEvent(event)) return await processPostback(rawEvent.id, sourceUserHash, event);

    if (!isTextEvent(event)) {
      await prisma.$transaction([
        prisma.rawEvent.update({ where: { id: rawEvent.id }, data: { parseStatus: "UNSUPPORTED" } }),
        prisma.reviewItem.create({
          data: { rawEventId: rawEvent.id, reason: "UNSUPPORTED_MESSAGE_TYPE", details: { eventType: event.type } },
        }),
      ]);
      return { status: "unsupported", message: "This message type was retained for review." };
    }

    const normalized = normalizeAlertText(event.message.text);
    const normalizedTextHash = hashText(normalized);
    const parsed = parseUobAlert(event.message.text, receivedAt);
    const inferredYear = parsed.ok
      ? parsed.value.occurredOn.getUTCFullYear()
      : new Date(receivedAt.getTime() + 7 * 60 * 60 * 1000).getUTCFullYear();
    const contentDedupeKey = hashText(`${sourceUserHash}|${normalizedTextHash}|${inferredYear}`);

    const duplicate = await prisma.rawEvent.findFirst({
      where: { contentDedupeKey, id: { not: rawEvent.id } },
      select: { id: true },
    });
    if (duplicate) {
      await prisma.rawEvent.update({
        where: { id: rawEvent.id },
        data: { normalizedTextHash, parseStatus: "DUPLICATE", duplicateOfId: duplicate.id },
      });
      return { status: "duplicate", message: "This alert was already recorded." };
    }

    try {
      await prisma.rawEvent.update({ where: { id: rawEvent.id }, data: { normalizedTextHash, contentDedupeKey } });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const first = await prisma.rawEvent.findUnique({ where: { contentDedupeKey }, select: { id: true } });
        await prisma.rawEvent.update({
          where: { id: rawEvent.id },
          data: { normalizedTextHash, parseStatus: "DUPLICATE", duplicateOfId: first?.id },
        });
        return { status: "duplicate", message: "This alert was already recorded." };
      }
      throw error;
    }

    if (!parsed.ok) {
      const parseStatus = parsed.reason === "CONFLICT" ? "CONFLICT" : "UNRECOGNIZED";
      await prisma.$transaction([
        prisma.rawEvent.update({ where: { id: rawEvent.id }, data: { parseStatus, parseError: parsed.details } }),
        prisma.reviewItem.create({
          data: { rawEventId: rawEvent.id, reason: parsed.reason, details: parsed.partial as Prisma.InputJsonValue | undefined },
        }),
      ]);
      return { status: "review", message: "I could not safely parse this alert. It was retained for review." };
    }

    const transaction = await prisma.$transaction(async (db) => {
      const created = await createTransactionFromParsed(db, rawEvent.id, parsed.value);
      await db.rawEvent.update({ where: { id: rawEvent.id }, data: { parseStatus: "PARSED" } });
      return created;
    });
    return {
      status: "recorded",
      transaction: {
        id: transaction.id,
        type: transaction.type,
        amountMinor: transaction.amountMinor,
        merchant: transaction.merchant.displayName,
        category: transaction.category.name,
        occurredOn: transaction.occurredOn,
      },
    };
  } catch (error) {
    await prisma.rawEvent.update({
      where: { id: rawEvent.id },
      data: { parseStatus: "FAILED", parseError: error instanceof Error ? error.message.slice(0, 500) : "Unknown processing error" },
    });
    throw error;
  }
}

export async function handleLineWebhook(rawBody: string, signature: string | null): Promise<WebhookResponse> {
  const channelSecret = requireEnv("LINE_CHANNEL_SECRET");
  if (!validateLineSignature(rawBody, signature, channelSecret)) {
    return { status: 401, body: { ok: false, error: "Invalid signature" } };
  }

  let body: LineWebhookBody;
  try {
    body = JSON.parse(rawBody) as LineWebhookBody;
    if (!Array.isArray(body.events)) throw new Error("events must be an array");
  } catch {
    return { status: 400, body: { ok: false, error: "Invalid payload" } };
  }

  const bodyHash = hashText(rawBody);
  let delivery = await prisma.webhookDelivery.findFirst({ where: { bodyHash }, orderBy: { receivedAt: "desc" } });
  if (delivery?.replyStatus === "SENT") {
    return { status: 200, body: { ok: true, processed: body.events.length } };
  }
  if (!delivery) {
    delivery = await prisma.webhookDelivery.create({
      data: {
        body: body as unknown as Prisma.InputJsonValue,
        bodyHash,
        replyStatus: body.events.some((event) => Boolean(event.replyToken)) ? "PENDING" : "NOT_REQUIRED",
      },
    });
  }

  const receivedAt = delivery.receivedAt;
  const results: ProcessedEventResult[] = [];
  let failures = 0;
  for (let index = 0; index < body.events.length; index += 1) {
    const event = body.events[index];
    try {
      results.push(await processEvent(delivery.id, event, eventId(event, bodyHash, index), eventTimestamp(event, receivedAt)));
    } catch {
      failures += 1;
      results.push({ status: "failed", message: "An event could not be processed and will be retried." });
    }
  }

  const allowedUser = env.LINE_ALLOWED_USER_ID;
  const replyToken = body.events.find(
    (event) => event.replyToken && eventUserId(event) === allowedUser,
  )?.replyToken;
  if (replyToken && results.length > 0) {
    try {
      await sendLineReply(replyToken, buildReplyMessages(results), requireEnv("LINE_CHANNEL_ACCESS_TOKEN"));
      await prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: { replyStatus: "SENT", status: failures ? "PARTIAL" : "PROCESSED", processedAt: new Date(), replyError: null },
      });
    } catch (error) {
      await prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          replyStatus: "FAILED",
          status: failures ? "PARTIAL" : "PROCESSED",
          processedAt: new Date(),
          replyError: error instanceof Error ? error.message.slice(0, 500) : "LINE reply failed",
        },
      });
      return { status: 500, body: { ok: false, processed: results.length, error: "Reply failed" } };
    }
  } else {
    await prisma.webhookDelivery.update({
      where: { id: delivery.id },
      data: {
        status: failures ? "PARTIAL" : "PROCESSED",
        replyStatus: "NOT_REQUIRED",
        processedAt: new Date(),
      },
    });
  }

  return failures
    ? { status: 500, body: { ok: false, processed: results.length, error: "Some events failed" } }
    : { status: 200, body: { ok: true, processed: results.length } };
}
