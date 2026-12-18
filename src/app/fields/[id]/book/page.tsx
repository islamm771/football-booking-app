import BookingTimeSelector from "@/components/booking/booking-time-selector";
import type { PriceRule } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";
import {
  formatMinutes,
  getLocalDate,
  getZonedDateTimeUtc,
  isValidDate,
} from "@/lib/utils";
import Link from "next/link";
import { notFound } from "next/navigation";

type BookPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string }>;
};

export default async function BookPage({
  params,
  searchParams,
}: BookPageProps) {
  const { id } = await params;
  const { date } = await searchParams;

  const field = await prisma.field.findFirst({
    where: {
      id,
      isActive: true,
      tenant: { is: { status: "ACTIVE" } },
    },
    select: {
      id: true,
      name: true,
      tenantId: true,
      minDurationMinutes: true,
      durationStepMinutes: true,
      pricePerHour: true,
      availabilityRules: { orderBy: { opensAtMin: "asc" } },
      tenant: {
        select: {
          name: true,
          phone: true,
          city: true,
          currency: true,
          timezone: true,
          instapayNumber: true,
          vodafoneCashNumber: true,
          orangeCashNumber: true,
        },
      },
    },
  });

  if (!field) notFound();

  const today = getLocalDate(new Date(), field.tenant.timezone);

  const selectedDate =
    date && isValidDate(date) && date >= today ? date : today;

  const [year, month, day] = selectedDate.split("-").map(Number);

  const selectedDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  const availabilityRules = field.availabilityRules.filter(
    (rule) => rule.dayOfWeek === selectedDay,
  );

  const dayStart = getZonedDateTimeUtc(selectedDate, 0, field.tenant.timezone);

  const now = new Date();
  const dateObj = new Date(`${selectedDate}T00:00:00.000Z`);

  // الملعب ممكن يقفل بعد منتصف الليل (closesAtMin > 1440)، فلازم نجيب الحجوزات لحد وقت الإغلاق
  const lastMinute = Math.max(
    1440,
    ...availabilityRules.map((rule) => rule.closesAtMin),
  );
  const rangeEnd = new Date(dayStart.getTime() + lastMinute * 60000);

  const [bookings, pricingRules] = await Promise.all([
    prisma.booking.findMany({
      where: {
        tenantId: field.tenantId,
        fieldId: field.id,
        startsAt: { lt: rangeEnd },
        endsAt: { gt: dayStart },
        // الحجز المؤقت اللي مهلته خلصت مبقاش بيقفل الميعاد
        OR: [
          { status: "CONFIRMED" },
          {
            status: "PENDING",
            OR: [{ holdExpiresAt: null }, { holdExpiresAt: { gt: now } }],
          },
        ],
      },
      select: { startsAt: true, endsAt: true },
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

  const priceRules: PriceRule[] = pricingRules.map((r) => ({
    fieldId: r.fieldId,
    dayOfWeek: r.dayOfWeek,
    fromMin: r.fromMin,
    toMin: r.toMin,
    pricePerHour: Number(r.pricePerHour),
    priority: r.priority,
  }));

  const bookedIntervals = bookings.map((booking) => ({
    startMin: Math.floor(
      (booking.startsAt.getTime() - dayStart.getTime()) / 60000,
    ),
    endMin: Math.ceil(
      (booking.endsAt.getTime() - dayStart.getTime()) / 60000,
    ),
  }));

  // الدقيقة الحالية بالنسبة لبداية اليوم المختار (سالبة لو اليوم في المستقبل)
  const nowMin = Math.floor((now.getTime() - dayStart.getTime()) / 60000);

  const days = [
    "الأحد",
    "الإثنين",
    "الثلاثاء",
    "الأربعاء",
    "الخميس",
    "الجمعة",
    "السبت",
  ];

  return (
    <main dir="rtl" className="min-h-screen bg-[#080f0c] text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <Link href="/" className="text-2xl font-black text-green-400">
            ملعب<span className="text-white">ك</span>
          </Link>

          <Link
            href={`/fields/${field.id}`}
            className="text-sm text-zinc-400 hover:text-white"
          >
            العودة لتفاصيل الملعب
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-12">
        <div className="mb-8">
          <h1 className="mt-2 text-3xl font-black">احجز ملعبك</h1>
          <p className="mt-2 text-zinc-400">
            اختار التاريخ والوقت المناسب لماتشك.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="space-y-6 lg:col-span-2">
            <div className="rounded-2xl border border-white/10 bg-[#111b15] p-6">
              <h2 className="text-xl font-bold">اختار تاريخ الحجز</h2>

              <p className="mt-2 text-sm text-zinc-400">
                {days[selectedDay]} - {selectedDate}
              </p>

              <form action={`/fields/${field.id}/book`} method="GET">
                <input
                  type="date"
                  name="date"
                  min={today}
                  defaultValue={selectedDate}
                  className="mt-5 w-full rounded-xl border border-white/10 bg-[#080f0c] px-4 py-4 text-white outline-none focus:border-green-500"
                />

                <button
                  type="submit"
                  className="mt-4 w-full rounded-xl bg-green-500 py-3 font-bold text-black hover:bg-green-400"
                >
                  عرض مواعيد اليوم
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111b15] p-6">
              <h2 className="text-xl font-bold">مواعيد تشغيل الملعب</h2>

              <p className="mt-2 text-sm text-zinc-400">
                {days[selectedDay]} - {selectedDate}
              </p>

              {availabilityRules.length > 0 ? (
                <>
                  <div className="mt-5 space-y-3">
                    {availabilityRules.map((rule) => (
                      <div
                        key={rule.id}
                        className="flex items-center justify-between rounded-xl bg-green-500/10 p-4"
                      >
                        <span className="text-sm text-zinc-300">
                          فترة التشغيل
                        </span>

                        <span className="font-semibold text-green-400">
                          {formatMinutes(rule.opensAtMin)}
                          {" - "}
                          {formatMinutes(rule.closesAtMin)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 border-t border-white/10 pt-6">
                    <h3 className="mb-4 font-bold">احجز الآن</h3>

                    {/* key بيعمل reset للـ wizard لما التاريخ يتغير */}
                    <BookingTimeSelector
                      key={selectedDate}
                      fieldId={field.id}
                      selectedDate={selectedDate}
                      dayOfWeek={selectedDay}
                      nowMin={nowMin}
                      timezone={field.tenant.timezone}
                      ownerPhone={field.tenant.phone}
                      rules={availabilityRules}
                      minDurationMinutes={field.minDurationMinutes}
                      durationStepMinutes={field.durationStepMinutes}
                      bookedIntervals={bookedIntervals}
                      priceRules={priceRules}
                      fallbackPrice={
                        field.pricePerHour != null
                          ? Number(field.pricePerHour)
                          : null
                      }
                      instapayNumber={field.tenant.instapayNumber}
                      vodafoneCashNumber={field.tenant.vodafoneCashNumber}
                      orangeCashNumber={field.tenant.orangeCashNumber}
                    />
                  </div>
                </>
              ) : (
                <div className="mt-5 rounded-xl bg-red-500/10 p-5 text-center text-sm text-red-400">
                  الملعب مغلق في هذا اليوم.
                </div>
              )}
            </div>
          </section>

          <aside>
            <div className="sticky top-8 rounded-2xl border border-white/10 bg-[#111b15] p-6">
              <h2 className="text-lg font-bold">ملخص الحجز</h2>

              <div className="mt-5 space-y-4 text-sm">
                <div>
                  <p className="text-zinc-500">الملعب</p>
                  <p className="mt-1 font-semibold">{field.name}</p>
                </div>

                <div>
                  <p className="text-zinc-500">المنشأة</p>
                  <p className="mt-1 font-semibold">{field.tenant.name}</p>
                </div>

                <div>
                  <p className="text-zinc-500">الموقع</p>
                  <p className="mt-1 font-semibold">
                    {field.tenant.city || "غير محدد"}
                  </p>
                </div>

                <div>
                  <p className="text-zinc-500">التاريخ</p>
                  <p className="mt-1 font-semibold">{selectedDate}</p>
                </div>

                <div>
                  <p className="text-zinc-500">أقل مدة للحجز</p>
                  <p className="mt-1 font-semibold">
                    {field.minDurationMinutes} دقيقة
                  </p>
                </div>
              </div>

              <div className="my-5 border-t border-white/10" />

              <p className="text-xs leading-6 text-zinc-500">
                الحجز بيتأكد بعد دفع مقدم 25% ومراجعة صاحب الملعب للتحويل.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}