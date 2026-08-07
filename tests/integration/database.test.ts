import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";

const testUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testUrl ? describe : describe.skip;

describeWithDatabase("PostgreSQL integration", () => {
  const db = new PrismaClient({ datasourceUrl: testUrl });
  afterAll(() => db.$disconnect());

  it("enforces LINE event idempotency", async () => {
    const delivery = await db.webhookDelivery.create({
      data: { body: { events: [] }, bodyHash: `test-${Date.now()}` },
    });
    const data = {
      deliveryId: delivery.id,
      webhookEventId: `event-${Date.now()}`,
      eventType: "message",
      rawPayload: { type: "message" },
      sourceUserHash: "test-user-hash",
    };
    await db.rawEvent.create({ data });
    await expect(db.rawEvent.create({ data })).rejects.toMatchObject({ code: "P2002" });
    await db.webhookDelivery.delete({ where: { id: delivery.id } });
  });
});
