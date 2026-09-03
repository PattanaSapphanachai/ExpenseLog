ALTER TABLE "transactions" ADD COLUMN "paidAt" TIMESTAMP(3);

CREATE INDEX "transactions_paidAt_idx" ON "transactions"("paidAt");
