-- Loans and EMIs (F32): a loan owns one monthly bill, its EMI.
-- CreateEnum
CREATE TYPE "LoanKind" AS ENUM ('LAPTOP', 'PHONE', 'BIKE', 'DEGREE', 'HOME', 'OTHER');

-- CreateTable
CREATE TABLE "Loan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "kind" "LoanKind" NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "rateBp" INTEGER NOT NULL,
    "months" INTEGER NOT NULL,
    "emiPaise" INTEGER NOT NULL,
    "paid" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Loan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Loan_billId_key" ON "Loan"("billId");

-- CreateIndex
CREATE INDEX "Loan_userId_createdAt_idx" ON "Loan"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_billId_fkey" FOREIGN KEY ("billId") REFERENCES "Bill"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "Loan" ADD CONSTRAINT "Loan_amounts_positive" CHECK ("amountPaise" > 0 AND "emiPaise" > 0 AND "rateBp" >= 0);
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_paid_range" CHECK ("paid" >= 0 AND "paid" <= "months");
