import { countDebts } from "@/lib/payments/debts";
import { countOwedRefunds } from "@/lib/payments/owed";
import { prisma } from "@/lib/prisma";
import { requireTenantUser } from "@/lib/tenant";
import { getLocalDate, getZonedDateTimeUtc } from "@/lib/utils";
import Link from "next/link";

const roleLabels: Record<string, string> = {
  OWNER: "صاحب المنشأة",
  STAFF: "موظف",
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

  const today = getLocalDate(new Date(), tenant.timezone);
  const dayStart = getZonedDateTimeUtc(today, 0, tenant.timezone);
  const dayEnd = getZonedDateTimeUtc(nextDay(today), 0, tenant.timezone);

  const [todayBookings, pendingPayments, fieldsCount, owedCount, debtsCount] = await Promise.all([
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
    prisma.field.count({ where: { tenantId: tenant.id, isActive: true } }),
    countOwedRefunds(tenant.id),
    countDebts(tenant.id),
  ]);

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

      {owedCount > 0 && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-red-500/20 bg-red-500/10 p-5">
          <p className="text-sm leading-7 text-red-300">
            فيه {owedCount.toLocaleString("ar-EG")} حجز ملغي وفيه فلوس عميل محتاجة تتردّ
            أو تتقفل.
          </p>
          <Link
            href="/dashboard/payments#owed"
            className="shrink-0 rounded-xl bg-red-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-400"
          >
            افتحها
          </Link>
        </div>
      )}

      {debtsCount > 0 && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-yellow-500/20 bg-yellow-500/10 p-5">
          <p className="text-sm leading-7 text-yellow-300">
            فيه {debtsCount.toLocaleString("ar-EG")} حجز ميعاده عدّى ولسه عليه متبقي ما
            اتحصّلش (لم يحضر أو محتاج حسم).
          </p>
          <Link
            href="/dashboard/payments#debts"
            className="shrink-0 rounded-xl bg-yellow-500 px-4 py-2.5 text-sm font-bold text-black hover:bg-yellow-400"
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