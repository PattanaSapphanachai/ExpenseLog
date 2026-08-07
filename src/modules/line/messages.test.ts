import { describe, expect, it } from "vitest";
import { buildReplyMessages } from "./messages";

describe("LINE reply summaries", () => {
  it("combines several events from one webhook request", () => {
    const messages = buildReplyMessages([
      { status: "recorded", transaction: { id: "1", type: "PURCHASE", amountMinor: 33_200, merchant: "Grab", category: "Transport", occurredOn: new Date("2026-08-06") } },
      { status: "duplicate" },
      { status: "review" },
    ]);
    expect(messages).toHaveLength(1);
    expect(messages[0].text).toContain("3 messages processed: 1 recorded, 1 duplicate, 1 need review");
  });
});
