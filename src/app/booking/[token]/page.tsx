import CustomerPushButton from "@/components/dashboard/customer-push-button";
import {
  bookingCode,
  bookingStatusView,
  formatDurationAr,
  maskPhone,
  PAYMENT_STATUS_LABEL,
  paymentRows,
  SOURCE_LABEL,
  toWhatsAppNumber,
  type StatusTone,
} from "@/lib/booking-status";
import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "حالة الحجز",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Props = { params: Promise<{ token: string }> };

const toneClass: Record<StatusTone, string> = {
  ok: "border-green-500/30 bg-green-500/10 text-green-300",
  wait: "border-yellow-500/30 bg-yellow-500/10 text-yellow-300",
  warn: "border-orange-500/30 bg-orange-500/10 text-orange-300",
  bad: "border-red-500/30 bg-red-500/10 text-red-300",
};

const rowTone = { ok: "text-green-400", wait: "text-yellow-300", bad: "text-red-400" } as const;

const egp = (n: unknown) => `${Number(n).toLocaleString("ar-EG")} جنيه`;

export default async function BookingStatusPage({ params }: Props) {
  const { token } = await params;
  // publicToken uuid: أي حاجة غير كده مش بنروح بيها للداتابيز أصلًا
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) notFound();

  const b = await prisma.booking.findUnique({
    where: { publicToken: token },
    select: {
      id: true,
      source: true,
      status: true,
      paymentStatus: true,
      startsAt: true,
      endsAt: true,
      createdAt: true,
      cancelledAt: true,
      holdExpiresAt: true,
      totalPrice: true,
      paidAmount: true,
      depositAmount: true,
      cancelReason: true,
      refundResolvedAt: true,
      publicToken: true,
      // ملاحظات الحجز (notes) داخلية للمنشأة: مش بتتعرض للعميل أبدًا
      field: { select: { name: true, type: true, address: true, mapsUrl: true, id: true } },
      tenant: { select: { name: true, phone: true, timezone: true } },
      customer: { select: { name: true, phone: true } }, // بياناته هو بس
      payments: {
        select: {
          kind: true,
          status: true,
          amount: true,
          method: true,
          paidAt: true,
          note: true,
          gatewayRef: true,
          senderRef: true,
          senderPhone: true,
        },
      },
    },
  });
  if (!b || b.source === "BLOCK") notFound();

  const payments = b.payments.map((p) => ({ ...p, amount: Number(p.amount) }));
  const view = bookingStatusView({
    status: b.status,
    holdExpiresAt: b.holdExpiresAt,
    totalPrice: Number(b.totalPrice),
    paidAmount: Number(b.paidAmount),
    cancelReason: b.cancelReason,
    refundResolved: !!b.refundResolvedAt,
    payments,
  });
  const rows = paymentRows(payments);

  const tz = b.tenant.timezone;
  const day = b.startsAt.toLocaleDateString("ar-EG", { timeZone: tz, dateStyle: "full" });
  const from = b.startsAt.toLocaleTimeString("ar-EG", { timeZone: tz, timeStyle: "short" });
  const to = b.endsAt.toLocaleTimeString("ar-EG", { timeZone: tz, timeStyle: "short" });
  const stamp = (d: Date) =>
    d.toLocaleString("ar-EG", { timeZone: tz, dateStyle: "medium", timeStyle: "short" });
  const deadline = view.deadline?.toLocaleString("ar-EG", {
    timeZone: tz,
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
  });

  const total = Number(b.totalPrice);
  const paid = Number(b.paidAmount);
  const refunded = rows.filter((r) => r.title.startsWith("استرداد")).reduce((s, r) => s + r.amount, 0);
  const remaining = Math.max(0, total - paid);
  const showRemaining = b.status !== "CANCELLED";

  const phone = b.tenant.phone;
  const wa = toWhatsAppNumber(phone);

  return (
    <main className="min-h-screen bg-[#080f0c] text-white">
      {b.status === "PENDING" && <meta httpEquiv="refresh" content="120" />}

      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link href={`/fields/${b.field.id}`} className="text-2xl font-black text-green-400">
            {/* ملعب<span className="text-white">ك</span> */}
            {b.tenant.name}
          </Link>

          <div className="flex gap-5 items-center">
            {b.status !== "CANCELLED" && (
              <CustomerPushButton token={b.publicToken} />
            )}
            <Link
              href="/"
              className="text-sm text-zinc-400 hover:text-white"
            >
              العودة للرئيسية
            </Link>
          </div>


        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-5 space-y-5">
        <p className="text-center text-sm text-zinc-400"></p>

        <section className={`space-y-3 rounded-2xl border p-6 ${toneClass[view.tone]}`}>
          <h1 className="text-2xl font-black">{view.title}</h1>
          {view.lines.map((l) => (
            <p key={l} className="text-sm leading-7">{l}</p>
          ))}
          {deadline && (
            <p className="rounded-xl bg-black/20 p-3 text-sm font-bold">
              آخر وقت لمراجعة التحويل: {deadline}
            </p>
          )}
        </section>

        {view.money.length > 0 && (
          <section className="space-y-2 rounded-2xl border border-white/10 bg-[#111b15] p-6">
            <h2 className="font-bold">الفلوس</h2>
            {view.money.map((l) => (
              <p key={l} className="text-sm leading-7 text-zinc-200">{l}</p>
            ))}
          </section>
        )}

        <section className="space-y-2 rounded-2xl border border-white/10 bg-[#111b15] p-6 text-sm">
          <h2 className="mb-2 font-bold">تفاصيل الحجز</h2>
          <Line label="رقم الحجز" value={<span dir="ltr" className="font-mono">{bookingCode(b.id)}</span>} />
          {b.customer?.name && <Line label="باسم" value={b.customer.name} />}
          {b.customer?.phone && (
            <Line label="رقم الهاتف" value={<span dir="ltr">{maskPhone(b.customer.phone)}</span>} />
          )}
          <Line label="الملعب" value={b.field.type ? `${b.field.name} (${b.field.type})` : b.field.name} />
          {b.field.address && <Line label="العنوان" value={b.field.address} />}
          <Line label="اليوم" value={day} />
          <Line label="الميعاد" value={`من ${from} إلى ${to}`} />
          <Line label="المدة" value={formatDurationAr(Math.round((b.endsAt.getTime() - b.startsAt.getTime()) / 60000))} />
          <Line label="طريقة الحجز" value={SOURCE_LABEL[b.source] ?? b.source} />
          <Line label="اتسجّل في" value={stamp(b.createdAt)} />
          {b.cancelledAt && <Line label="اتلغى في" value={stamp(b.cancelledAt)} />}
          {b.field.mapsUrl && (
            <a href={b.field.mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-block pt-2 text-green-400 underline">
              افتح الموقع على الخريطة
            </a>
          )}
        </section>

        <section className="space-y-2 rounded-2xl border border-white/10 bg-[#111b15] p-6 text-sm">
          <h2 className="mb-2 font-bold">الحساب</h2>
          <Line label="إجمالي الحجز" value={egp(total)} />
          <Line label="المقدم المطلوب" value={egp(b.depositAmount)} />
          <Line label="اللي دفعته (اتأكد)" value={egp(paid)} />
          {refunded > 0 && <Line label="اللي اتردّ لك" value={egp(refunded)} />}
          {showRemaining && <Line label="المتبقي" value={egp(remaining)} />}
          <Line label="حالة الدفع" value={PAYMENT_STATUS_LABEL[b.paymentStatus] ?? b.paymentStatus} />
        </section>

        {rows.length > 0 && (
          <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111b15] p-6 text-sm">
            <h2 className="font-bold">الدفعات</h2>
            <ul className="space-y-3">
              {rows.map((r, i) => (
                <li key={i} className="space-y-1 rounded-xl bg-[#080f0c] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold">{r.title}</span>
                    <span className="font-bold">{egp(r.amount)}</span>
                  </div>
                  <p className={`text-xs font-bold ${rowTone[r.tone]}`}>{r.status}</p>
                  <p className="text-xs leading-6 text-zinc-400">
                    {stamp(r.at)}
                    {r.from && (
                      <>
                        {" "}• من رقم <span dir="ltr">{r.from}</span>
                      </>
                    )}
                    {r.ref && (
                      <>
                        {" "}• رقم العملية <span dir="ltr" className="font-mono">{r.ref}</span>
                      </>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {phone && (
          <section className="space-y-3 rounded-2xl border border-white/10 bg-[#111b15] p-6">
            <h2 className="font-bold">محتاج تتواصل مع الملعب؟</h2>
            <p className="text-xs text-zinc-400">
              قوله رقم الحجز <span dir="ltr" className="font-mono font-bold text-zinc-200">{bookingCode(b.id)}</span>
            </p>
            <div className="flex flex-wrap gap-3">
              <a href={`tel:${phone}`} className="rounded-xl bg-green-500 px-5 py-2.5 text-sm font-bold text-black hover:bg-green-400">
                اتصل <span dir="ltr">{phone}</span>
              </a>
              {wa && (
                <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-bold hover:bg-white/5">
                  واتساب
                </a>
              )}
            </div>
          </section>
        )}

      </div>

      <footer className="px-6 py-8 text-center text-sm text-zinc-500 border-t border-white/10">
        احتفظ بالرابط ده، هو الطريقة الوحيدة لمتابعة حجزك.
      </footer>
    </main>
  );
}

function Line({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-zinc-400">{label}</span>
      <span className="text-left font-semibold">{value}</span>
    </div>
  );
}
