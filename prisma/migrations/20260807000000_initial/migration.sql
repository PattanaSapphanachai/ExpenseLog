-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('RECEIVED', 'PROCESSED', 'PARTIAL', 'FAILED');

-- CreateEnum
CREATE TYPE "ReplyStatus" AS ENUM ('NOT_REQUIRED', 'PENDING', 'SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "ParseStatus" AS ENUM ('PENDING', 'PARSED', 'DUPLICATE', 'UNRECOGNIZED', 'CONFLICT', 'UNSUPPORTED', 'FAILED');

-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('CREDIT_CARD');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('PURCHASE', 'CANCELLATION');

-- CreateEnum
CREATE TYPE "TransactionStatus" AS ENUM ('PROVISIONAL', 'CONFIRMED', 'IGNORED');

-- CreateEnum
CREATE TYPE "LedgerAccountType" AS ENUM ('EXPENSE', 'LIABILITY');

-- CreateEnum
CREATE TYPE "PostingSide" AS ENUM ('DEBIT', 'CREDIT');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('OPEN', 'RESOLVED', 'DISMISSED');

-- CreateTable
CREATE TABLE "webhook_deliveries" (
    "id" TEXT NOT NULL,
    "body" JSONB NOT NULL,
    "bodyHash" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "DeliveryStatus" NOT NULL DEFAULT 'RECEIVED',
    "replyStatus" "ReplyStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
    "replyError" TEXT,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "webhook_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "raw_events" (
    "id" TEXT NOT NULL,
    "deliveryId" TEXT NOT NULL,
    "webhookEventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "rawPayload" JSONB NOT NULL,
    "rawText" TEXT,
    "normalizedTextHash" TEXT,
    "contentDedupeKey" TEXT,
    "sourceUserHash" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "parseStatus" "ParseStatus" NOT NULL DEFAULT 'PENDING',
    "parseError" TEXT,
    "duplicateOfId" TEXT,

    CONSTRAINT "raw_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "AccountType" NOT NULL DEFAULT 'CREDIT_CARD',
    "cardLast4" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'THB',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "merchants" (
    "id" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "canonicalKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "merchants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "merchant_rules" (
    "id" TEXT NOT NULL,
    "matchKey" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "defaultCategoryId" TEXT,
    "defaultNote" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "merchant_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transactions" (
    "id" TEXT NOT NULL,
    "rawEventId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "type" "TransactionType" NOT NULL,
    "status" "TransactionStatus" NOT NULL DEFAULT 'PROVISIONAL',
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "occurredOn" DATE NOT NULL,
    "dateYearInferred" BOOLEAN NOT NULL DEFAULT true,
    "merchantRaw" TEXT NOT NULL,
    "merchantKey" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "availableCreditMinor" INTEGER,
    "parserConfidence" DOUBLE PRECISION NOT NULL,
    "semanticFingerprint" TEXT NOT NULL,
    "note" TEXT,
    "appliedRuleId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_accounts" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "LedgerAccountType" NOT NULL,
    "categoryId" TEXT,
    "accountId" TEXT,

    CONSTRAINT "ledger_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_postings" (
    "id" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "ledgerAccountId" TEXT NOT NULL,
    "side" "PostingSide" NOT NULL,
    "amountMinor" INTEGER NOT NULL,

    CONSTRAINT "ledger_postings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_items" (
    "id" TEXT NOT NULL,
    "rawEventId" TEXT,
    "transactionId" TEXT,
    "reason" TEXT NOT NULL,
    "details" JSONB,
    "status" "ReviewStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "review_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "webhook_deliveries_bodyHash_idx" ON "webhook_deliveries"("bodyHash");

-- CreateIndex
CREATE INDEX "webhook_deliveries_receivedAt_idx" ON "webhook_deliveries"("receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "raw_events_webhookEventId_key" ON "raw_events"("webhookEventId");

-- CreateIndex
CREATE UNIQUE INDEX "raw_events_contentDedupeKey_key" ON "raw_events"("contentDedupeKey");

-- CreateIndex
CREATE INDEX "raw_events_deliveryId_idx" ON "raw_events"("deliveryId");

-- CreateIndex
CREATE INDEX "raw_events_receivedAt_idx" ON "raw_events"("receivedAt");

-- CreateIndex
CREATE INDEX "raw_events_parseStatus_idx" ON "raw_events"("parseStatus");

-- CreateIndex
CREATE UNIQUE INDEX "accounts_cardLast4_key" ON "accounts"("cardLast4");

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "categories_name_key" ON "categories"("name");

-- CreateIndex
CREATE UNIQUE INDEX "merchants_canonicalKey_key" ON "merchants"("canonicalKey");

-- CreateIndex
CREATE UNIQUE INDEX "merchant_rules_matchKey_key" ON "merchant_rules"("matchKey");

-- CreateIndex
CREATE UNIQUE INDEX "transactions_rawEventId_key" ON "transactions"("rawEventId");

-- CreateIndex
CREATE INDEX "transactions_occurredOn_idx" ON "transactions"("occurredOn");

-- CreateIndex
CREATE INDEX "transactions_status_occurredOn_idx" ON "transactions"("status", "occurredOn");

-- CreateIndex
CREATE INDEX "transactions_merchantKey_idx" ON "transactions"("merchantKey");

-- CreateIndex
CREATE INDEX "transactions_semanticFingerprint_idx" ON "transactions"("semanticFingerprint");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_accounts_code_key" ON "ledger_accounts"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_accounts_categoryId_key" ON "ledger_accounts"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_accounts_accountId_key" ON "ledger_accounts"("accountId");

-- CreateIndex
CREATE INDEX "ledger_postings_ledgerAccountId_idx" ON "ledger_postings"("ledgerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_postings_transactionId_ledgerAccountId_side_key" ON "ledger_postings"("transactionId", "ledgerAccountId", "side");

-- CreateIndex
CREATE INDEX "review_items_status_createdAt_idx" ON "review_items"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "raw_events" ADD CONSTRAINT "raw_events_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "webhook_deliveries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raw_events" ADD CONSTRAINT "raw_events_duplicateOfId_fkey" FOREIGN KEY ("duplicateOfId") REFERENCES "raw_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "merchant_rules" ADD CONSTRAINT "merchant_rules_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "merchants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "merchant_rules" ADD CONSTRAINT "merchant_rules_defaultCategoryId_fkey" FOREIGN KEY ("defaultCategoryId") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_rawEventId_fkey" FOREIGN KEY ("rawEventId") REFERENCES "raw_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "merchants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_appliedRuleId_fkey" FOREIGN KEY ("appliedRuleId") REFERENCES "merchant_rules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_accounts" ADD CONSTRAINT "ledger_accounts_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_accounts" ADD CONSTRAINT "ledger_accounts_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_postings" ADD CONSTRAINT "ledger_postings_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "transactions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_postings" ADD CONSTRAINT "ledger_postings_ledgerAccountId_fkey" FOREIGN KEY ("ledgerAccountId") REFERENCES "ledger_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_items" ADD CONSTRAINT "review_items_rawEventId_fkey" FOREIGN KEY ("rawEventId") REFERENCES "raw_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_items" ADD CONSTRAINT "review_items_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "transactions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
