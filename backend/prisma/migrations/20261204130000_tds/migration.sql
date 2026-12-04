-- TDS on income (PRD F13): a rate per client and the TDS deducted per session.
ALTER TABLE "Client" ADD COLUMN "tdsRateBp" INTEGER NOT NULL DEFAULT 1000;
ALTER TABLE "Consultation" ADD COLUMN "tdsPaise" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Client" ADD CONSTRAINT "Client_tdsRate_check" CHECK ("tdsRateBp" BETWEEN 0 AND 5000);
ALTER TABLE "Consultation" ADD CONSTRAINT "Consultation_tds_check" CHECK ("tdsPaise" >= 0 AND "tdsPaise" <= "feePaise");
