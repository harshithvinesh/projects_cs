-- Subscriptions (F33): a subscription is a bill that repeats every month or year and shows as a tap on the
-- Overview. stoppedAt = turned off: it stays listed but is no longer due.
ALTER TYPE "BillRepeat" ADD VALUE 'YEARLY';

ALTER TABLE "Bill" ADD COLUMN "subscription" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "stoppedAt" TIMESTAMPTZ(3);
