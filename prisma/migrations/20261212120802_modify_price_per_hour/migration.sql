/*
  Warnings:

  - Made the column `pricePerHour` on table `PricingRule` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "PricingRule" ALTER COLUMN "pricePerHour" SET NOT NULL;
