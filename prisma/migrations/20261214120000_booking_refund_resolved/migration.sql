-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "refundResolvedAt" TIMESTAMPTZ(3);

-- CreateIndex
CREATE INDEX "Booking_tenantId_status_refundResolvedAt_idx" ON "Booking"("tenantId", "status", "refundResolvedAt");
