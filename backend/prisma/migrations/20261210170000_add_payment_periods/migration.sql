-- CreateTable
CREATE TABLE "PaymentPeriod" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "importRunId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentPeriod_pkey" PRIMARY KEY ("id")
);

-- AlterTable: add paymentPeriodId as nullable first for safety, then enforce
ALTER TABLE "Payment" ADD COLUMN "paymentPeriodId" TEXT;

-- Backfill: create a legacy period for any existing payments (none expected, but safe)
INSERT INTO "PaymentPeriod" ("id", "name", "startedAt", "isActive", "createdAt")
SELECT 'legacy_period', 'Periodo anterior', CURRENT_TIMESTAMP, false, CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM "Payment" WHERE "paymentPeriodId" IS NULL);

UPDATE "Payment" SET "paymentPeriodId" = 'legacy_period' WHERE "paymentPeriodId" IS NULL;

ALTER TABLE "Payment" ALTER COLUMN "paymentPeriodId" SET NOT NULL;

-- Drop old unique/index on paymentPeriod text
DROP INDEX IF EXISTS "Payment_beneficiaryId_paymentPeriod_key";
DROP INDEX IF EXISTS "Payment_paymentPeriod_idx";

-- CreateIndex
CREATE UNIQUE INDEX "PaymentPeriod_importRunId_key" ON "PaymentPeriod"("importRunId");
CREATE INDEX "PaymentPeriod_isActive_idx" ON "PaymentPeriod"("isActive");
CREATE INDEX "PaymentPeriod_startedAt_idx" ON "PaymentPeriod"("startedAt");
CREATE UNIQUE INDEX "Payment_beneficiaryId_paymentPeriodId_key" ON "Payment"("beneficiaryId", "paymentPeriodId");
CREATE INDEX "Payment_paymentPeriodId_idx" ON "Payment"("paymentPeriodId");

-- AddForeignKey
ALTER TABLE "PaymentPeriod" ADD CONSTRAINT "PaymentPeriod_importRunId_fkey" FOREIGN KEY ("importRunId") REFERENCES "ImportRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_paymentPeriodId_fkey" FOREIGN KEY ("paymentPeriodId") REFERENCES "PaymentPeriod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
