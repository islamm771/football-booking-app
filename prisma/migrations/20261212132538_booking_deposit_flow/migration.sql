/*
  Warnings:

  - You are about to drop the column `orangeCashNumber` on the `Tenant` table. All the data in the column will be lost.
  - You are about to drop the column `vodafoneCashNumber` on the `Tenant` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[publicToken]` on the table `Booking` will be added. If there are existing duplicate values, this will fail.
  - The required column `publicToken` was added to the `Booking` table with a prisma-level default value. This is not possible if the table is not empty. Please add this column as optional, then populate it before making it required.

*/
-- AlterEnum
ALTER TYPE "PaymentMethod" ADD VALUE 'INSTAPAY';

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "depositAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "holdExpiresAt" TIMESTAMPTZ(3),
ADD COLUMN     "publicToken" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "senderPhone" TEXT,
ADD COLUMN     "senderRef" TEXT;

-- AlterTable
ALTER TABLE "Tenant" DROP COLUMN "orangeCashNumber",
DROP COLUMN "vodafoneCashNumber",
ADD COLUMN     "depositPercent" INTEGER NOT NULL DEFAULT 25,
ADD COLUMN     "holdMinutes" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "instapayNumber" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Booking_publicToken_key" ON "Booking"("publicToken");

-- CreateIndex
CREATE INDEX "Booking_status_holdExpiresAt_idx" ON "Booking"("status", "holdExpiresAt");
