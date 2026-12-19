
import { listReceivables } from "@/lib/payments/debts";
import { countOwedRefunds } from "@/lib/payments/owed";
import { prisma } from "@/lib/prisma";
import { requireTenantUser } from "@/lib/tenant";
import { getLocalDate, getZonedDateTimeUtc } from "@/lib/utils";
import Link from "next/link";

const roleLabels: Record<string, string> = {
  OWNER: "صاحب المنشأة",
  STAFF: "موظف",
};

const egp = (amount: number) =>
  `${amount.toLocaleString("ar-EG")} جنيه`;

const statusLabels: Record<string, string> = {
  CONFIRMED: "مؤكد",
  NO_SHOW: "لم يحضر",
  COMPLETED: "مكتمل",
};

function nextDay(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const n = new Date(Date.UTC(y, m - 1, d + 1));

  return [
    n.getUTCFullYear(),
    String(n.getUTCMonth() + 1).padStart(2, "0"),
    String(n.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

export default async function DashboardHome() {
  const { tenant, role } = await requireTenantUser();

  const now = new Date();
  const today = getLocalDate(now, tenant.timezone);
  const dayStart = getZonedDateTimeUtc(today, 0, tenant.timezone);
  const dayEnd = getZonedDateTimeUtc(nextDay(today), 0, tenant.timezone);

  const [
    todayBookings,
    pendingPayments,
    fieldsCount,
    owedCount,
    receivables,
  ] = await Promise.all([
    prisma.booking.count({
      where: {
        tenantId: tenant.id,
        status: { in: ["PENDING", "CONFIRMED"] },
        startsAt: { gte: dayStart, lt: dayEnd },
      },
    }),
    prisma.payment.count({
      where: {
        tenantId: tenant.id,
        kind: "PAYMENT",
        status: "PENDING",
        booking: { status: "PENDING" },
      },
    }),
    prisma.field.count({
      where: { tenantId: tenant.id, isActive: true },
    }),
    countOwedRefunds(tenant.id),
    listReceivables(tenant.id),
  ]);

  const currentBookings = receivables.filter(
    (b) =>
      b.status === "NO_SHOW" ||
      b.status === "COMPLETED" ||
      (b.status === "CONFIRMED" && b.startsAt <= now),
  );

  const upcomingBookings = receivables.filter(
    (b) => b.status === "CONFIRMED" && b.startsAt > now,
  );

  const getRemaining = (booking: (typeof receivables)[number]) =>
    Math.max(
      0,
      Number(booking.totalPrice) - Number(booking.paidAmount),
    );

  const currentTotal = currentBookings.reduce(
    (sum, booking) => sum + getRemaining(booking),
    0,
  );

  const upcomingTotal = upcomingBookings.reduce(
    (sum, booking) => sum + getRemaining(booking),
    0,
  );

  const groupedCustomers = new Map<
    string,
    {
      id: string;
      name: string;
      phone: string;
      currentTotal: number;
      upcomingTotal: number;
      bookings: typeof receivables;
    }
  >();

  for (const booking of receivables) {
    if (!booking.customer) continue;

    const customerId = booking.customer.id;
    const remaining = getRemaining(booking);

    const customer = groupedCustomers.get(customerId) ?? {
      id: customerId,
      name: booking.customer.name,
      phone: booking.customer.phone,
      currentTotal: 0,
      upcomingTotal: 0,
      bookings: [],
    };

    if (
      booking.status === "NO_SHOW" ||
      booking.status === "COMPLETED" ||
      booking.startsAt <= now
    ) {
      customer.currentTotal += remaining;
    } else {
      customer.upcomingTotal += remaining;
    }

    customer.bookings.push(booking);
    groupedCustomers.set(customerId, customer);
  }

  const customers = [...groupedCustomers.values()].sort(
    (a, b) =>
      b.currentTotal + b.upcomingTotal -
      (a.currentTotal + a.upcomingTotal),
  );

  const stats = [
    {
      label: "حجوزات النهاردة",
      value: todayBookings,
      href: "/dashboard/bookings",
    },
    {
      label: "تحويلات مستنية المراجعة",
      value: pendingPayments,
      href: "/dashboard/payments",
      highlight: pendingPayments > 0,
    },
    {
      label: "فلوس لازم تتردّ",
      value: owedCount,
      href: "/dashboard/payments#owed",
      highlight: owedCount > 0,
    },
    {
      label: "الملاعب المفعّلة",
      value: fieldsCount,
      href: "/dashboard/fields",
    },
  ];

  const timeFmt = (date: Date) =>
    date.toLocaleTimeString("ar-EG", {
      timeZone: tenant.timezone,
      hour: "numeric",
      minute: "2-digit",
    });

  const dateFmt = (date: Date) =>
    getLocalDate(date, tenant.timezone);

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl font-black">أهلاً بيك 👋</h2>
        <p className="mt-2 text-sm text-zinc-400">
          {tenant.name} • {roleLabels[role] ?? role}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className={`rounded-2xl border p-6 transition hover:border-green-500/40 ${s.highlight
              ? "border-yellow-500/30 bg-yellow-500/10"
              : "border-white/10 bg-[#111b15]"
              }`}
          >
            <p className="text-sm text-zinc-400">{s.label}</p>
            <p
              className={`mt-2 text-4xl font-black ${s.highlight ? "text-yellow-400" : "text-green-400"
                }`}
            >
              {s.value.toLocaleString("ar-EG")}
            </p>
          </Link>
        ))}
      </div>

      {/* المستحقات */}
      <div className="space-y-5 rounded-2xl border border-white/10 bg-[#111b15] p-5 sm:p-6">
        <div>
          <h3 className="text-xl font-black">فلوس محتاج أحصّلها</h3>
          <p className="mt-1 text-sm text-zinc-400">
            متابعة المبالغ المتبقية على العملاء وحجوزاتهم.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4">
            <p className="text-sm text-red-300">مستحق دلوقتي</p>
            <p className="mt-2 text-2xl font-black text-red-300">
              {egp(currentTotal)}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {currentBookings.length.toLocaleString("ar-EG")} حجز •{" "}
              {
                new Set(
                  currentBookings
                    .map((b) => b.customerId)
                    .filter(Boolean),
                ).size
              }{" "}
              عميل
            </p>
          </div>

          <div className="rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-4">
            <p className="text-sm text-yellow-300">قادم</p>
            <p className="mt-2 text-2xl font-black text-yellow-300">
              {egp(upcomingTotal)}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {upcomingBookings.length.toLocaleString("ar-EG")} حجز •{" "}
              {
                new Set(
                  upcomingBookings
                    .map((b) => b.customerId)
                    .filter(Boolean),
                ).size
              }{" "}
              عميل
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
          <div>
            <p className="text-sm text-zinc-400">إجمالي المطلوب تحصيله</p>
            <p className="text-2xl font-black text-green-400">
              {egp(currentTotal + upcomingTotal)}
            </p>
          </div>
          <p className="text-xs text-zinc-500">
            {receivables.length.toLocaleString("ar-EG")} حجز •{" "}
            {customers.length.toLocaleString("ar-EG")} عميل
          </p>
        </div>

        {customers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-sm text-zinc-400">
            مفيش مبالغ مستحقة على العملاء حاليًا.
          </div>
        ) : (
          <div className="space-y-3">
            {customers.map((customer) => (
              <div
                key={customer.id}
                className="space-y-3 rounded-xl border border-white/10 bg-[#080f0c] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-white">{customer.name}</p>
                    <a
                      href={`tel:${customer.phone}`}
                      dir="ltr"
                      className="mt-1 inline-flex text-sm text-green-400 hover:text-green-300"
                    >
                      {customer.phone} • اتصال
                    </a>
                  </div>

                  <div className="text-left">
                    <p className="text-xs text-zinc-500">
                      إجمالي المتبقي
                    </p>
                    <p className="font-black text-green-400">
                      {egp(customer.currentTotal + customer.upcomingTotal)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {customer.bookings.map((booking) => {
                    const remaining = getRemaining(booking);
                    const bookingDate = dateFmt(booking.startsAt);
                    const isCurrent =
                      booking.status === "NO_SHOW" ||
                      booking.status === "COMPLETED" ||
                      booking.startsAt <= now;

                    return (
                      <Link
                        key={booking.id}
                        href={`/dashboard/bookings?date=${bookingDate}`}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/5 bg-white/3 p-3 transition hover:border-green-500/30 hover:bg-white/5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-zinc-200">
                            {booking.field.name}
                          </p>
                          <p className="mt-1 text-xs text-zinc-500">
                            {bookingDate} • {timeFmt(booking.startsAt)} -{" "}
                            {timeFmt(booking.endsAt)}
                          </p>
                          <p className="mt-1 text-xs text-zinc-400">
                            {statusLabels[booking.status] ?? booking.status}
                            {" • "}
                            {isCurrent ? "مستحق دلوقتي" : "قادم"}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-yellow-300">
                            {egp(remaining)}
                          </span>
                          <span className="text-xs text-zinc-500">فتح</span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {owedCount > 0 && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-red-500/20 bg-red-500/10 p-5">
          <p className="text-sm leading-7 text-red-300">
            فيه {owedCount.toLocaleString("ar-EG")} حجز ملغي وفيه فلوس عميل محتاجة تتردّ أو تتقفل.
          </p>
          <Link
            href="/dashboard/payments#owed"
            className="shrink-0 rounded-xl bg-red-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-400"
          >
            افتحها
          </Link>
        </div>
      )}

      {pendingPayments > 0 && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-yellow-500/20 bg-yellow-500/10 p-5">
          <p className="text-sm leading-7 text-yellow-400">
            فيه {pendingPayments.toLocaleString("ar-EG")} تحويل محتاج مراجعتك.
            العميل مستني تأكيد الحجز.
          </p>
          <Link
            href="/dashboard/payments"
            className="shrink-0 rounded-xl bg-green-500 px-4 py-2.5 text-sm font-bold text-black hover:bg-green-400"
          >
            راجع التحويلات
          </Link>
        </div>
      )}
    </section>
  );
}
