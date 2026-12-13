-- Run AFTER the initial Prisma migration (see README.md).
-- Guarantees at the database level that no two active bookings overlap on
-- the same field, regardless of how many clients click at the same moment.

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1) No double booking. Cancelled bookings free the slot.
--    '[)' = start inclusive, end exclusive → 20:00-21:00 and 21:00-22:00 are OK.
ALTER TABLE "Booking"
  ADD CONSTRAINT "booking_no_overlap"
  EXCLUDE USING gist (
    "fieldId" WITH =,
    tstzrange("startsAt", "endsAt", '[)') WITH &&
  ) WHERE ("status" <> 'CANCELLED');

-- 2) Sanity checks
ALTER TABLE "Booking"
  ADD CONSTRAINT "booking_time_valid"    CHECK ("endsAt" > "startsAt"),
  ADD CONSTRAINT "booking_amounts_valid" CHECK ("totalPrice" >= 0 AND "paidAmount" >= 0),
  ADD CONSTRAINT "booking_customer_required"
    CHECK ("source" = 'BLOCK' OR "customerId" IS NOT NULL);

ALTER TABLE "AvailabilityRule"
  ADD CONSTRAINT "availability_valid"
  CHECK ("dayOfWeek" BETWEEN 0 AND 6
     AND "opensAtMin" >= 0
     AND "closesAtMin" > "opensAtMin"
     AND "closesAtMin" <= 2880);

ALTER TABLE "PricingRule"
  ADD CONSTRAINT "pricing_valid"
  CHECK (("dayOfWeek" IS NULL OR "dayOfWeek" BETWEEN 0 AND 6)
     AND "fromMin" >= 0
     AND "toMin" > "fromMin"
     AND "toMin" <= 2880
     AND "pricePerHour" >= 0);

ALTER TABLE "RecurringBooking"
  ADD CONSTRAINT "recurring_valid"
  CHECK ("dayOfWeek" BETWEEN 0 AND 6
     AND "startMin" >= 0
     AND "durationMin" > 0
     AND ("endDate" IS NULL OR "endDate" >= "startDate"));

ALTER TABLE "Payment"
  ADD CONSTRAINT "payment_amount_positive" CHECK ("amount" > 0);


CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Booking" ADD CONSTRAINT booking_time_valid CHECK ("endsAt" > "startsAt");

ALTER TABLE "Booking" ADD CONSTRAINT booking_no_overlap
  EXCLUDE USING gist (
    "fieldId" WITH =,
    tstzrange("startsAt", "endsAt", '[)') WITH &&
  ) WHERE (status <> 'CANCELLED');
