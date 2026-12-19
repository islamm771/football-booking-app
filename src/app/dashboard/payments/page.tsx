import BookingActions from "@/components/dashboard/booking-actions";
import OwedRefundActions from "@/components/dashboard/owed-refund-actions";
import PaymentActions from "@/components/dashboard/payment-actions";
import PaymentsSearch from "@/components/dashboard/payments-search";
import RefundPanel from "@/components/dashboard/refund-panel";
import ReviveButton from "@/components/dashboard/revive-button";
import { listDebts } from "@/lib/payments/debts";
import { refundHintFrom } from "@/lib/payments/methods";
import { listOwedRefundsWithRevive } from "@/lib/payments/owed";
import { prisma } from "@/lib/prisma";
import { requireTenantUser } from "@/lib/tenant";
import Link from "next/link";
import { Suspense } from "react";

type Props = { searchParams: Promise<{ q?: string; status?: string }> };

const methodLabels: Record<string, string> = {
  INSTAPAY: "إنستا باي",
  VODAFONE_CASH: "فودافون كاش",
  ORANGE_CASH: "أورانج كاش",
  CASH: "كاش",
  ONLINE: "أونلاين",
};

function isExpired(holdExpiresAt: Date | null) {
  return !!holdExpiresAt && holdExpiresAt.getTime() < Date.now();
}

function searchFilter(q: string) {
  const digits = q.replace(/\D/g, "");
  return {
    OR: [
      { gatewayRef: { contains: q, mode: "insensitive" as const } },
      { senderRef: { contains: q, mode: "insensitive" as const } },
      { senderPhone: { contains: digits || q } },
      {
        booking: {
          customer: { name: { contains: q, mode: "insensitive" as const } },
        },
      },
      { booking: { customer: { phone: { contains: digits || q } } } },
      {
        booking: {
          field: { name: { contains: q, mode: "insensitive" as const } },
        },
      },
    ],
  };
}

const egp = (n: unknown) => `${Number(n).toLocaleString("ar-EG")} جنيه`;

export default async function PaymentsPage({ searchParams }: Props) {
  const { tenant, role } = await requireTenantUser();
  const isOwner = role === "OWNER";
  const { q: rawQ, status } = await searchParams;

  const q = (rawQ ?? "").trim().slice(0, 60);
  const search = q ? searchFilter(q) : {};
  const reviewedStatus: ("SUCCEEDED" | "FAILED")[] =
    status === "ok"
      ? ["SUCCEEDED"]
      : status === "rejected"
        ? ["FAILED"]
        : ["SUCCEEDED", "FAILED"];

  const fmt = (d: Date) =>
    d.toLocaleString("ar-EG", {
      timeZone: tenant.timezone,
      dateStyle: "full",
      timeStyle: "short",
    });

  const [pending, reviewed, owed, debts] = await Promise.all([
    prisma.payment.findMany({
      where: {
        tenantId: tenant.id,
        kind: "PAYMENT",
        status: "PENDING",
        ...search,
      },
      include: { booking: { include: { field: true, customer: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.payment.findMany({
      where: {
        tenantId: tenant.id,
        kind: "PAYMENT",
        status: { in: reviewedStatus },
        ...search,
      },
      include: { booking: { include: { field: true, customer: true } } },
      orderBy: { paidAt: "desc" },
      take: q ? 50 : 15,
    }),
    listOwedRefundsWithRevive(tenant.id),
    listDebts(tenant.id),
  ]);

  const withQ = (s?: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (s) p.set("status", s);
    return `/dashboard/payments${p.size ? `?${p}` : ""}`;
  };

  const tab = (href: string, active: boolean, text: string) => (
    <Link
      href={href}
      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${active
        ? "bg-green-500 text-black"
        : "bg-white/5 text-zinc-400 hover:text-white"
        }`}
    >
      {text}
    </Link>
  );

  return (
    <section className="space-y-8">
      <div>
        <h2 className="text-2xl font-black">التحويلات</h2>
        <p className="mt-2 text-sm text-zinc-400">
          راجع التحويل على تطبيق البنك أو المحفظة، وبعدها أكّد الحجز.
        </p>
      </div>

      <Suspense>
        <PaymentsSearch />
      </Suspense>

      {/* ───── فلوس لازم تتردّ ───── */}
      {owed.length > 0 && (
        <div id="owed" className="space-y-4">
          <h3 className="text-lg font-bold">
            فلوس لازم تتردّ{" "}
            <span className="text-red-400">
              ({owed.length.toLocaleString("ar-EG")})
            </span>
          </h3>
          <p className="text-sm leading-7 text-zinc-400">
            حجوزات اتلغت وفيها فلوس عميل. رجّعها من تطبيق المحفظة وسجّلها هنا، أو
            اقفل الحالة لو مفيش حاجة تتردّ.
          </p>

          <ul className="grid gap-4 lg:grid-cols-2">
            {owed.map((b) => {
              const held = Number(b.paidAmount);
              const transfers = b.payments.filter(
                (p) =>
                  p.kind === "PAYMENT" &&
                  p.method !== "CASH" &&
                  (p.status === "PENDING" || p.status === "FAILED"),
              );

              return (
                <li
                  key={b.id}
                  className="space-y-4 rounded-2xl border border-red-500/20 bg-[#111b15] p-5"
                >
                  <div>
                    <p className="text-lg font-bold">{b.customer?.name ?? "—"}</p>
                    <p dir="ltr" className="mt-1 text-right text-sm text-zinc-400">
                      {b.customer?.phone}
                    </p>
                  </div>

                  <div className="space-y-2 rounded-xl bg-[#080f0c] p-4 text-sm">
                    <Row label="الملعب" value={b.field.name} />
                    <Row label="الميعاد" value={fmt(b.startsAt)} />
                    <Row label="سبب الإلغاء" value={b.cancelReason ?? "—"} />
                    {held > 0 && (
                      <Row
                        label="مدفوع ومسجّل عندك"
                        value={<span className="font-bold text-yellow-300">{egp(held)}</span>}
                      />
                    )}
                  </div>

                  {transfers.length > 0 && (
                    <ul className="space-y-2 text-xs leading-6 text-zinc-300">
                      {transfers.map((t) => (
                        <li key={t.id} className="rounded-xl bg-yellow-500/10 p-3">
                          تحويل {egp(t.amount)} بـ {methodLabels[t.method] ?? t.method}
                          {t.senderPhone && (
                            <>
                              {" "}من رقم{" "}
                              <span dir="ltr" className="font-bold">
                                {t.senderPhone}
                              </span>
                            </>
                          )}
                          {(t.gatewayRef ?? t.senderRef) && (
                            <>
                              {" "}• رقم العملية{" "}
                              <span dir="ltr" className="font-mono">
                                {t.gatewayRef ?? t.senderRef}
                              </span>
                            </>
                          )}
                          {" "}•{" "}
                          {t.status === "PENDING"
                            ? "لسه ما اتراجعش"
                            : t.note?.includes("قبل مراجعة")
                              ? "اتقفل من غير مراجعة"
                              : "اترفض"}
                          . لو وصلك فعلًا، رجّعه للعميل.
                        </li>
                      ))}
                    </ul>
                  )}

                  {b.canRevive && (
                    <div className="space-y-3 rounded-xl border border-green-500/20 bg-green-500/10 p-4">
                      <p className="text-sm leading-7 text-green-200">
                        الميعاد ده <strong>لسه فاضي</strong>. لو التحويل وصلك فعلًا تقدر
                        تثبّت الحجز للعميل بدل ما ترجّع له فلوسه.
                      </p>
                      <ReviveButton
                        bookingId={b.id}
                        amountLabel={egp(
                          transfers
                            .filter((t) => t.note?.includes("قبل مراجعة"))
                            .reduce((sum, t) => sum + Number(t.amount), 0),
                        )}
                      />
                    </div>
                  )}

                  {b.slotTaken && (
                    <p className="rounded-xl bg-yellow-500/10 p-3 text-xs leading-6 text-yellow-300">
                      الميعاد ده اتحجز لحد تاني، فمينفعش يتثبّت. رجّع الفلوس للعميل.
                    </p>
                  )}

                  {isOwner ? (
                    <div className="flex flex-wrap items-start gap-3">
                      {held > 0 && (
                        <RefundPanel
                          bookingId={b.id}
                          refundable={held}
                          hint={refundHintFrom(b.payments)}
                        />
                      )}
                      <OwedRefundActions bookingId={b.id} />
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500">
                      صاحب المنشأة هو اللي يحسم الفلوس دي.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* ───── مستحقات على عملاء ───── */}
      {debts.length > 0 && (
        <div id="debts" className="space-y-4">
          <h3 className="text-lg font-bold">
            مستحقات على عملاء{" "}
            <span className="text-yellow-300">
              ({debts.length.toLocaleString("ar-EG")})
            </span>
          </h3>
          <p className="text-sm leading-7 text-zinc-400">
            حجوزات ميعادها عدّى ولسه عليها متبقي ما اتحصّلش. «لم يحضر» بيفضل المتبقي مستحق
            على العميل، وتقدر تحصّله كاش في أي وقت. الحجز المؤكد اللي ميعاده خلص ومحدش
            حسمه: حصّله (بيتسجّل مكتمل) أو سجّله «لم يحضر».
          </p>

          <ul className="grid gap-4 lg:grid-cols-2">
            {debts.map((b) => {
              const due = Math.max(0, Number(b.totalPrice) - Number(b.paidAmount));
              const label =
                b.status === "NO_SHOW"
                  ? "لم يحضر"
                  : b.status === "CONFIRMED"
                    ? "محتاج حسم"
                    : "مكتمل وعليه متبقي";
              return (
                <li
                  key={b.id}
                  className="space-y-4 rounded-2xl border border-yellow-500/20 bg-[#111b15] p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-bold">{b.customer?.name ?? "—"}</p>
                      <p dir="ltr" className="mt-1 text-right text-sm text-zinc-400">
                        {b.customer?.phone}
                      </p>
                    </div>
                    <span className="rounded-full bg-yellow-500/10 px-3 py-1 text-xs font-bold text-yellow-300">
                      {label}
                    </span>
                  </div>

                  <div className="space-y-2 rounded-xl bg-[#080f0c] p-4 text-sm">
                    <Row label="الملعب" value={b.field.name} />
                    <Row label="الميعاد" value={fmt(b.startsAt)} />
                    <Row label="مدفوع" value={egp(b.paidAmount)} />
                    <Row
                      label="المستحق"
                      value={<span className="font-bold text-yellow-300">{egp(due)}</span>}
                    />
                  </div>

                  <BookingActions
                    bookingId={b.id}
                    status={b.status}
                    remaining={due}
                    paid={Number(b.paidAmount)}
                    hasStarted
                    pendingTransfer={0}
                    canRefund={false}
                    refundHint={{ method: "CASH", phone: null }}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* ───── مستنية المراجعة ───── */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold">
          مستنية المراجعة{" "}
          <span className="text-yellow-400">
            ({pending.length.toLocaleString("ar-EG")})
          </span>
        </h3>

        {pending.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#111b15] p-10 text-center text-sm text-zinc-400">
            {q
              ? `مفيش تحويلات مستنية تطابق "${q}"`
              : "مفيش تحويلات مستنية مراجعة ✅"}
          </div>
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {pending.map((p) => {
              const b = p.booking;
              const expired = isExpired(b.holdExpiresAt);
              const cancelled = b.status === "CANCELLED";

              return (
                <li
                  key={p.id}
                  className="space-y-4 rounded-2xl border border-white/10 bg-[#111b15] p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-bold">
                        {b.customer?.name ?? "—"}
                      </p>
                      <p
                        dir="ltr"
                        className="mt-1 text-right text-sm text-zinc-400"
                      >
                        {b.customer?.phone}
                      </p>
                    </div>
                    <div className="text-left">
                      <p className="text-2xl font-black text-green-400">
                        {egp(p.amount)}
                      </p>
                      <p className="text-xs text-zinc-500">المقدم المطلوب</p>
                    </div>
                  </div>

                  <div className="space-y-2 rounded-xl bg-[#080f0c] p-4 text-sm">
                    <Row label="الملعب" value={b.field.name} />
                    <Row label="الميعاد" value={fmt(b.startsAt)} />
                    <Row label="إجمالي الحجز" value={egp(b.totalPrice)} />
                    <Row
                      label="طريقة التحويل"
                      value={methodLabels[p.method] ?? p.method}
                    />
                    <Row
                      label="رقم العملية"
                      value={
                        <span dir="ltr" className="font-mono">
                          {p.gatewayRef ?? p.senderRef ?? "—"}
                        </span>
                      }
                    />
                    <Row label="وقت الإرسال" value={fmt(p.createdAt)} />
                  </div>

                  {cancelled ? (
                    <p className="rounded-xl bg-red-500/10 p-3 text-xs leading-6 text-red-400">
                      الحجز ده اتلغى. لو التحويل وصلك فعلاً، رجّع الفلوس للعميل.
                    </p>
                  ) : (
                    <>
                      {expired && (
                        <p className="rounded-xl bg-yellow-500/10 p-3 text-xs leading-6 text-yellow-400">
                          مهلة المراجعة خلصت. لسه تقدر تأكّد طالما حد تاني مخدش
                          الميعاد.
                        </p>
                      )}
                      <PaymentActions paymentId={p.id} />
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* ───── آخر المراجعات ───── */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold">آخر المراجعات</h3>
          <div className="flex gap-2">
            {tab(withQ(), !status, "الكل")}
            {tab(withQ("ok"), status === "ok", "اتأكد")}
            {tab(withQ("rejected"), status === "rejected", "مرفوض")}
          </div>
        </div>

        {reviewed.length === 0 ? (
          <p className="rounded-xl bg-[#111b15] p-4 text-center text-sm text-zinc-500">
            مفيش نتائج.
          </p>
        ) : (
          <ul className="max-h-96 space-y-2 overflow-y-auto" dir="ltr">
            {reviewed.map((p) => {
              const ok = p.status === "SUCCEEDED";
              return (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111b15] px-4 py-3 text-sm"
                  dir="rtl"
                >
                  <div>
                    <p className="font-semibold">
                      {p.booking.customer?.name ?? "—"} •{" "}
                      {p.booking.field.name}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {fmt(p.booking.startsAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold">{egp(p.amount)}</span>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${ok
                        ? "bg-green-500/10 text-green-400"
                        : "bg-red-500/10 text-red-400"
                        }`}
                    >
                      {ok ? "اتأكد" : "مرفوض"}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-zinc-500">{label}</span>
      <span className="text-left font-medium text-zinc-200">{value}</span>
    </div>
  );
}