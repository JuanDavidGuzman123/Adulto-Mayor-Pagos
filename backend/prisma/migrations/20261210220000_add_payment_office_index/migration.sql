-- CreateIndex
CREATE INDEX "Payment_paymentPeriodId_registeredById_idx" ON "Payment"("paymentPeriodId", "registeredById");
