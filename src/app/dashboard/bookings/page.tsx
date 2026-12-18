
import BookingCard from "@/components/dashboard/booking-card";
import ManualBookingForm from "@/components/dashboard/manual-booking-form";
import RefundPanel from "@/components/dashboard/refund-panel";
import { refundHintFrom } from "@/lib/payments/methods";
import { prisma } from "@/lib/prisma";
import { requireTenantUser } from "@/lib/tenant";
import { getLocalDate, getZonedDateTimeUtc, isValidDate } from "@/lib/utils";
import Link from "next/link";

type Props = {
  searchParams: Promise<{ date?: string }>;
};

const dayNames = [
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];

const egp = (n: number) => `${n.toLocaleString("ar-EG")} جنيه`;

function shiftDay(dateStr: string, delta: number) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const n = new Date(Date.UTC(y, m - 1, d + delta));

  return [
    n.getUTCFullYear(),
    String(n.getUTCMonth() + 1).padStart(2, "0"),
    String(n.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function todayFor(timezone: string) {
  return getLocalDate(new Date(), timezone);
}


export default async function BookingsPage({ searchParams }: Props) {
  const { tenant, role } = await requireTenantUser();
  const canRefund = role === "OWNER";
  const { date } = await searchParams;

  const today = todayFor(tenant.timezone);
  const selected = date && isValidDate(date) ? date : today;

  const dayStart = getZonedDateTimeUtc(selected, 0, tenant.timezone);
  const dayEnd = getZonedDateTimeUtc(
    shiftDay(selected, 1),
    0,
    tenant.timezone
  );

  const [bookings, fields] = await Promise.all([
    prisma.booking.findMany({
      where: {
        tenantId: tenant.id,
        startsAt: {
          gte: dayStart,
          lt: dayEnd,
        },
      },
      include: {
        field: true,
        customer: true,
        payments: {
          select: {
            kind: true,
            status: true,
            amount: true,
            method: true,
            senderPhone: true,
            paidAt: true,
          },
        },
      },
      orderBy: {
        startsAt: "asc",
      },
    }),

    prisma.field.findMany({
      where: {
        tenantId: tenant.id,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
  ]);

  const timeFmt = (date: Date) =>
    date.toLocaleTimeString("ar-EG", {
      timeZone: tenant.timezone,
      hour: "numeric",
      minute: "2-digit",
    });

  const [y, m, d] = selected.split("-").map(Number);

  const dayName = dayNames[
    new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  ];

  const live = bookings.filter((b) => b.status !== "CANCELLED");
  const cancelled = bookings.filter((b) => b.status === "CANCELLED");

  const expected = live
    .filter((b) => b.status !== "NO_SHOW")
    .reduce((sum, b) => sum + Number(b.totalPrice), 0);

  const navBtn = "rounded-xl border border-white/10 px-4 py-2.5 text-sm font-bold text-zinc-300 transition hover:bg-white/5 hover:text-white";


  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black">الحجوزات</h2>

          <p className="mt-2 text-sm text-zinc-400">
            {dayName} • {selected}
            {selected === today && " (النهارده)"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/dashboard/bookings?date=${shiftDay(selected, -1)}`}
            className={navBtn}
          >
            → اليوم اللي قبله
          </Link>

          {selected !== today && (
            <Link href="/dashboard/bookings" className={navBtn}>
              النهارده
            </Link>
          )}

          <Link
            href={`/dashboard/bookings?date=${shiftDay(selected, 1)}`}
            className={navBtn}
          >
            اليوم اللي بعده ←
          </Link>
        </div>
      </div>

      <form method="GET" className="flex items-center gap-2">
        <input
          type="date"
          name="date"
          defaultValue={selected}
          className="rounded-xl border border-white/10 bg-[#111b15] px-4 py-2.5 text-sm text-white outline-none scheme-dark focus:border-green-500"
        />

        <button className="cursor-pointer rounded-xl bg-green-500 px-4 py-2.5 text-sm font-bold text-black hover:bg-green-400">
          عرض
        </button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#111b15] p-5">
          <p className="text-sm text-zinc-400">عدد الحجوزات</p>
          <p className="mt-1 text-3xl font-black text-green-400">
            {live.length.toLocaleString("ar-EG")}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#111b15] p-5">
          <p className="text-sm text-zinc-400">
            إجمالي قيمة الحجوزات
          </p>
          <p className="mt-1 text-3xl font-black text-green-400">
            {egp(expected)}
          </p>
        </div>
      </div>

      {fields.length > 0 && (
        <ManualBookingForm date={selected} fields={fields} />
      )}

      {live.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#111b15] p-10 text-center text-sm text-zinc-400">
          مفيش حجوزات في اليوم ده.
        </div>
      ) : (
        <ul className="space-y-3">
          {live.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              timezone={tenant.timezone}
              canRefund={canRefund}
            />
          ))}
        </ul>
      )}

      {cancelled.length > 0 && (
        <details className="rounded-2xl border border-white/10 bg-[#111b15] p-5">
          <summary className="cursor-pointer text-sm font-bold text-zinc-400">
            حجوزات ملغية (
            {cancelled.length.toLocaleString("ar-EG")})
          </summary>

          <ul className="mt-4 space-y-2">
            {cancelled.map((booking) => {
              const refunded = booking.payments
                .filter((p) => p.kind === "REFUND" && p.status === "SUCCEEDED")
                .reduce((sum, p) => sum + Number(p.amount), 0);
              const netPaid = Number(booking.paidAmount);

              return (
                <li
                  key={booking.id}
                  className="space-y-2 rounded-xl bg-[#080f0c] px-4 py-3 text-sm text-zinc-400"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {booking.customer?.name ?? "—"} • {booking.field.name} •{" "}
                      {timeFmt(booking.startsAt)} - {timeFmt(booking.endsAt)}
                    </span>

                    <span className="text-xs text-zinc-500">
                      {booking.cancelReason}
                    </span>
                  </div>

                  {(netPaid > 0 || refunded > 0) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span>
                        {refunded > 0 && (
                          <span className="text-purple-300">
                            اتردّ {egp(refunded)}
                          </span>
                        )}
                        {refunded > 0 && netPaid > 0 && " • "}
                        {netPaid > 0 && (
                          <span className="text-yellow-300">
                            لسه عندك {egp(netPaid)} من فلوس العميل
                          </span>
                        )}
                      </span>

                      {netPaid > 0 && canRefund && (
                        <RefundPanel
                          bookingId={booking.id}
                          refundable={netPaid}
                          hint={refundHintFrom(booking.payments)}
                        />
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}
