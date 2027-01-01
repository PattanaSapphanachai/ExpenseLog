import type { Prisma } from "@prisma/client";
import { expect, it, vi } from "vitest";
import { purchaseAlert } from "../../../tests/fixtures/uob-alerts";
import { createTransactionFromParsed } from "@/modules/transactions/create";
import { retryReview } from "./retry";

vi.mock("@/modules/transactions/create", () => ({
  createTransactionFromParsed: vi.fn(async () => ({ id: "recovered" })),
}));

function setup(rawText = purchaseAlert.replaceAll("332.00", "144.5")) {
  const rawEvent = {
    id: "event", rawText, sourceUserHash: "user", parseStatus: "UNRECOGNIZED",
    receivedAt: new Date("2026-08-07T00:00:00Z"),
  };
  const reviewItem = {
    findFirst: vi.fn().mockResolvedValue({ rawEvent }),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    update: vi.fn(),
  };
  const events = { findUnique: vi.fn().mockResolvedValue({ id: "event" }), update: vi.fn() };
  const db = { reviewItem, rawEvent: events } as unknown as Prisma.TransactionClient;
  return { db, reviewItem, events };
}

it("recovers from the original date and only posts once for competing retries", async () => {
  const { db, reviewItem, events } = setup();
  reviewItem.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
  expect(await retryReview(db, "review")).toEqual({ transactionId: "recovered" });
  expect(await retryReview(db, "review")).toHaveProperty("error");
  expect(createTransactionFromParsed).toHaveBeenCalledTimes(1);
  expect(createTransactionFromParsed).toHaveBeenCalledWith(db, "event", expect.objectContaining({
    occurredOn: new Date("2026-08-06T00:00:00Z"), amountMinor: 14450,
  }));
  expect(events.update).toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({ parseStatus: "PARSED", parseError: null }),
  }));
});

it("keeps an unrecognized alert open", async () => {
  const { db, reviewItem, events } = setup("unsupported alert");
  expect(await retryReview(db, "review")).toHaveProperty("error");
  expect(reviewItem.updateMany).not.toHaveBeenCalled();
  expect(events.update).not.toHaveBeenCalled();
});
