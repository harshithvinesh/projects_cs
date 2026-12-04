-- Shared counters for rate limits and the login lock, so several API servers agree
-- (docs/superpowers/specs/2026-12-04-scaling-basics-design.md). Not tied to User:
-- keys are hashed or IP-based and rows expire on their own.
CREATE TABLE "RateLimitHit" (
    "key" TEXT NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "hits" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateLimitHit_pkey" PRIMARY KEY ("key", "windowStart")
);

CREATE INDEX "RateLimitHit_expiresAt_idx" ON "RateLimitHit"("expiresAt");
