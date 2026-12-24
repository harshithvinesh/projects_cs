-- Trades (F10): what you invest in, and each buy and sale. A new role, Investor (F31).
ALTER TYPE "Role" ADD VALUE 'INVESTOR';

CREATE TYPE "HoldingKind" AS ENUM ('STOCK', 'FUND', 'ETF', 'GOLD', 'OTHER');
CREATE TYPE "TradeSide" AS ENUM ('BUY', 'SELL');

CREATE TABLE "Holding" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "kind" "HoldingKind" NOT NULL,
    "pricePaise" INTEGER,
    "pricedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Holding_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Holding_price_positive" CHECK ("pricePaise" > 0)
);

CREATE TABLE "Trade" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "holdingId" TEXT NOT NULL,
    "side" "TradeSide" NOT NULL,
    "quantityMilli" INTEGER NOT NULL,
    "pricePaise" INTEGER NOT NULL,
    "chargesPaise" INTEGER NOT NULL DEFAULT 0,
    "date" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Trade_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Trade_amounts" CHECK ("quantityMilli" > 0 AND "pricePaise" > 0 AND "chargesPaise" >= 0)
);

CREATE UNIQUE INDEX "Holding_userId_name_key" ON "Holding"("userId", "name");
CREATE INDEX "Trade_userId_date_idx" ON "Trade"("userId", "date");
CREATE INDEX "Trade_holdingId_idx" ON "Trade"("holdingId");

ALTER TABLE "Holding" ADD CONSTRAINT "Holding_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Trade" ADD CONSTRAINT "Trade_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Trade" ADD CONSTRAINT "Trade_holdingId_fkey" FOREIGN KEY ("holdingId") REFERENCES "Holding"("id") ON DELETE CASCADE ON UPDATE CASCADE;
