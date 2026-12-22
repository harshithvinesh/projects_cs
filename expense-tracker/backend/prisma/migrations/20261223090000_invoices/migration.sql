-- Invoices (F20): a PDF invoice from unpaid sessions, with a UPI QR code. Numbers count up per financial year.
-- AlterTable
ALTER TABLE "Consultation" ADD COLUMN     "invoiceId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "upiId" TEXT;

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "fy" INTEGER NOT NULL,
    "seq" INTEGER NOT NULL,
    "issuedAt" TIMESTAMPTZ(3) NOT NULL,
    "dueAt" TIMESTAMPTZ(3) NOT NULL,
    "cancelledAt" TIMESTAMPTZ(3),
    "fromName" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "upiId" TEXT NOT NULL,
    "mood" "Mood" NOT NULL,
    "lines" JSONB NOT NULL,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Invoice_clientId_issuedAt_idx" ON "Invoice"("clientId", "issuedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_userId_fy_seq_key" ON "Invoice"("userId", "fy", "seq");

-- CreateIndex
CREATE INDEX "Consultation_invoiceId_idx" ON "Consultation"("invoiceId");

-- AddForeignKey
ALTER TABLE "Consultation" ADD CONSTRAINT "Consultation_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- The shared demo account can't change its settings, so give it a UPI ID (made up: nobody can pay it).
UPDATE "User" SET "upiId" = 'demo@example' WHERE "email" = 'demo@example.com';
