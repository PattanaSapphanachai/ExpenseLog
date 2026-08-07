import { env, requireEnv } from "@/lib/env";
import { createPostbackData } from "./security";
import { expenseEffect, formatAlertDate, formatBaht } from "@/modules/uob/format";
import type { LineTextMessage } from "./types";

export interface ProcessedEventResult {
  status: "recorded" | "duplicate" | "review" | "unsupported" | "updated" | "failed";
  transaction?: {
    id: string;
    type: "PURCHASE" | "CANCELLATION";
    amountMinor: number;
    merchant: string;
    category: string;
    occurredOn: Date;
  };
  message?: string;
  reply?: LineTextMessage;
}

function transactionText(transaction: NonNullable<ProcessedEventResult["transaction"]>) {
  const effect = expenseEffect(transaction.type, transaction.amountMinor);
  const label = transaction.type === "PURCHASE" ? "expense" : "cancellation";
  return `Recorded ${label}: ${formatBaht(effect, true)} at ${transaction.merchant}, ${transaction.category}, ${formatAlertDate(transaction.occurredOn)}.`;
}

export function buildReplyMessages(results: ProcessedEventResult[]): LineTextMessage[] {
  if (results.length === 1) {
    const result = results[0];
    if (result.reply) return [result.reply];
    if (result.status === "recorded" && result.transaction) {
      const secret = requireEnv("POSTBACK_HMAC_SECRET");
      const id = result.transaction.id;
      return [{
        type: "text",
        text: transactionText(result.transaction),
        quickReply: {
          items: [
            { type: "action", action: { type: "postback", label: "Confirm", data: createPostbackData("confirm", id, secret), displayText: "Confirm transaction" } },
            { type: "action", action: { type: "postback", label: "Category", data: createPostbackData("choose-category", id, secret), displayText: "Change category" } },
            { type: "action", action: { type: "postback", label: "Ignore", data: createPostbackData("ignore", id, secret), displayText: "Ignore transaction" } },
            { type: "action", action: { type: "uri", label: "Add alias", uri: `${env.APP_URL}/transactions/${id}#alias` } },
          ],
        },
      }];
    }
    return [{ type: "text", text: result.message ?? "The message was retained for review." }];
  }

  const recorded = results.filter((result) => result.status === "recorded").length;
  const duplicates = results.filter((result) => result.status === "duplicate").length;
  const review = results.filter((result) => ["review", "unsupported", "failed"].includes(result.status)).length;
  return [{
    type: "text",
    text: `${results.length} messages processed: ${recorded} recorded, ${duplicates} duplicate${duplicates === 1 ? "" : "s"}, ${review} need review. Open ${env.APP_URL}/transactions for details.`,
  }];
}
