-- Enforce booking integrity in the database (idempotent: safe on a DB that already has
-- these constraints from a manual run, and on a fresh DB built by `prisma migrate deploy`).

CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
  -- No two non-cancelled bookings may overlap on the same field ([) = back-to-back is allowed)
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_no_overlap') THEN
    ALTER TABLE "Booking"
      ADD CONSTRAINT "booking_no_overlap"
      EXCLUDE USING gist (
        "fieldId" WITH =,
        tstzrange("startsAt", "endsAt", '[)') WITH &&
      ) WHERE ("status" <> 'CANCELLED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_time_valid') THEN
    ALTER TABLE "Booking" ADD CONSTRAINT "booking_time_valid" CHECK ("endsAt" > "startsAt");
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_amounts_valid') THEN
    ALTER TABLE "Booking" ADD CONSTRAINT "booking_amounts_valid"
      CHECK ("totalPrice" >= 0 AND "paidAmount" >= 0 AND "depositAmount" >= 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_customer_required') THEN
    ALTER TABLE "Booking" ADD CONSTRAINT "booking_customer_required"
      CHECK ("source" = 'BLOCK' OR "customerId" IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'availability_valid') THEN
    ALTER TABLE "AvailabilityRule" ADD CONSTRAINT "availability_valid"
      CHECK ("dayOfWeek" BETWEEN 0 AND 6 AND "opensAtMin" >= 0
         AND "closesAtMin" > "opensAtMin" AND "closesAtMin" <= 2880);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pricing_valid') THEN
    ALTER TABLE "PricingRule" ADD CONSTRAINT "pricing_valid"
      CHECK (("dayOfWeek" IS NULL OR "dayOfWeek" BETWEEN 0 AND 6)
         AND "fromMin" >= 0 AND "toMin" > "fromMin" AND "toMin" <= 2880 AND "pricePerHour" >= 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recurring_valid') THEN
    ALTER TABLE "RecurringBooking" ADD CONSTRAINT "recurring_valid"
      CHECK ("dayOfWeek" BETWEEN 0 AND 6 AND "startMin" >= 0 AND "durationMin" > 0
         AND ("endDate" IS NULL OR "endDate" >= "startDate"));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payment_amount_positive') THEN
    ALTER TABLE "Payment" ADD CONSTRAINT "payment_amount_positive" CHECK ("amount" > 0);
  END IF;
END $$;
