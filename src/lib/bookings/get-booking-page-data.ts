
import type { PriceRule } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";
import {
    getLocalDate,
    getZonedDateTimeUtc,
    isValidDate,
} from "@/lib/utils";
import { notFound } from "next/navigation";

export async function getBookingPageData(id: string, date?: string) {
  const field = await prisma.field.findFirst({
    where: {
      id,
      isActive: true,
      tenant: {
        is: { status: "ACTIVE" },
      },
    },
    select: {
      id: true,
      name: true,
      tenantId: true,
      minDurationMinutes: true,
      durationStepMinutes: true,
      pricePerHour: true,
      availabilityRules: {
        orderBy: { opensAtMin: "asc" },
      },
      tenant: {
        select: {
          name: true,
          city: true,
          currency: true,
          timezone: true,
          instapayNumber: true,
          vodafoneCashNumber: true,
          orangeCashNumber: true,
          phone: true,
        },
      },
    },
  });

  if (!field) notFound();

  const today = getLocalDate(new Date(), field.tenant.timezone);

  const selectedDate =
    date && isValidDate(date) && date >= today ? date : today;

  const [year, month, day] = selectedDate.split("-").map(Number);

  const selectedDay = new Date(
    Date.UTC(year, month - 1, day),
  ).getUTCDay();

  const availabilityRules = field.availabilityRules.filter(
    (rule) => rule.dayOfWeek === selectedDay,
  );

  const dayStart = getZonedDateTimeUtc(
    selectedDate,
    0,
    field.tenant.timezone,
  );

  const now = new Date();
  const dateObj = new Date(`${selectedDate}T00:00:00.000Z`);

  // The field may close after midnight.
  const lastMinute = Math.max(
    1440,
    ...availabilityRules.map((rule) => rule.closesAtMin),
  );

  const rangeEnd = new Date(
    dayStart.getTime() + lastMinute * 60000,
  );

  const [bookings, pricingRules] = await Promise.all([
    prisma.booking.findMany({
      where: {
        tenantId: field.tenantId,
        fieldId: field.id,
        startsAt: { lt: rangeEnd },
        endsAt: { gt: dayStart },
        OR: [
          { status: "CONFIRMED" },
          {
            status: "PENDING",
            OR: [
              { holdExpiresAt: null },
              { holdExpiresAt: { gt: now } },
            ],
          },
        ],
      },
      select: {
        startsAt: true,
        endsAt: true,
      },
    }),

    prisma.pricingRule.findMany({
      where: {
        tenantId: field.tenantId,
        isActive: true,
        AND: [
          { OR: [{ fieldId: field.id }, { fieldId: null }] },
          { OR: [{ dayOfWeek: selectedDay }, { dayOfWeek: null }] },
          { OR: [{ validFrom: null }, { validFrom: { lte: dateObj } }] },
          { OR: [{ validTo: null }, { validTo: { gte: dateObj } }] },
        ],
      },
    }),
  ]);

  const priceRules: PriceRule[] = pricingRules.map((rule) => ({
    fieldId: rule.fieldId,
    dayOfWeek: rule.dayOfWeek,
    fromMin: rule.fromMin,
    toMin: rule.toMin,
    pricePerHour: Number(rule.pricePerHour),
    priority: rule.priority,
  }));

  const bookedIntervals = bookings.map((booking) => ({
    startMin: Math.floor(
      (booking.startsAt.getTime() - dayStart.getTime()) / 60000,
    ),
    endMin: Math.ceil(
      (booking.endsAt.getTime() - dayStart.getTime()) / 60000,
    ),
  }));

  const nowMin = Math.floor(
    (now.getTime() - dayStart.getTime()) / 60000,
  );

  return {
    field,
    today,
    selectedDate,
    selectedDay,
    availabilityRules,
    nowMin,
    bookedIntervals,
    priceRules,
  };
}

export type BookingPageData = Awaited<
  ReturnType<typeof getBookingPageData>
>;
