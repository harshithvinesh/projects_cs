-- Planned buys (docs/superpowers/specs/2026-12-10-planned-buys-design.md): bigger buys saved up for month by
-- month; SetAside rows are the owner's confirmed set-asides, one per item per IST month.
-- CreateTable
CREATE TABLE "PlannedBuy" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "pricePaise" INTEGER NOT NULL,
    "buyBy" VARCHAR(7) NOT NULL,
    "categoryId" TEXT,
    "boughtAt" TIMESTAMPTZ(3),
    "paidPaise" INTEGER,
    "transactionId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlannedBuy_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PlannedBuy_price_range" CHECK ("pricePaise" BETWEEN 100 AND 1000000000),
    CONSTRAINT "PlannedBuy_paid_range" CHECK ("paidPaise" IS NULL OR "paidPaise" BETWEEN 100 AND 1000000000),
    CONSTRAINT "PlannedBuy_buy_by_format" CHECK ("buyBy" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

-- CreateTable
CREATE TABLE "SetAside" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "plannedBuyId" TEXT NOT NULL,
    "month" VARCHAR(7) NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SetAside_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "SetAside_amount_positive" CHECK ("amountPaise" > 0),
    CONSTRAINT "SetAside_month_format" CHECK ("month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

-- CreateIndex
CREATE UNIQUE INDEX "PlannedBuy_transactionId_key" ON "PlannedBuy"("transactionId");

-- CreateIndex
CREATE INDEX "PlannedBuy_userId_boughtAt_idx" ON "PlannedBuy"("userId", "boughtAt");

-- CreateIndex
CREATE INDEX "SetAside_userId_month_idx" ON "SetAside"("userId", "month");

-- CreateIndex
CREATE UNIQUE INDEX "SetAside_plannedBuyId_month_key" ON "SetAside"("plannedBuyId", "month");

-- AddForeignKey
ALTER TABLE "PlannedBuy" ADD CONSTRAINT "PlannedBuy_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedBuy" ADD CONSTRAINT "PlannedBuy_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedBuy" ADD CONSTRAINT "PlannedBuy_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SetAside" ADD CONSTRAINT "SetAside_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SetAside" ADD CONSTRAINT "SetAside_plannedBuyId_fkey" FOREIGN KEY ("plannedBuyId") REFERENCES "PlannedBuy"("id") ON DELETE CASCADE ON UPDATE CASCADE;
