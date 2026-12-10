-- Income target (docs/superpowers/specs/2026-12-10-income-target-design.md): what the owner wants to keep
-- after tax in an IST month; months without a row inherit the latest earlier row that isn't one-off.
CREATE TABLE "IncomeTarget" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "month" VARCHAR(7) NOT NULL,
    "keepPaise" INTEGER NOT NULL,
    "oneOff" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IncomeTarget_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "IncomeTarget_keep_range" CHECK ("keepPaise" BETWEEN 100 AND 1000000000),
    CONSTRAINT "IncomeTarget_month_format" CHECK ("month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

CREATE UNIQUE INDEX "IncomeTarget_userId_month_key" ON "IncomeTarget"("userId", "month");

ALTER TABLE "IncomeTarget" ADD CONSTRAINT "IncomeTarget_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
