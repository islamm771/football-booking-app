"use client";

import {
  cancelBooking,
  collectCash,
  completeBooking,
  markNoShow,
} from "@/app/dashboard/bookings/actions";
import {
  REFUND_METHODS,
  REFUND_METHOD_LABELS,
  type RefundHint,
  type RefundMethod,
} from "@/lib/payments/methods";
import { useState, useTransition } from "react";

type Props = {
  bookingId: string;
  status: string;
  remaining: number;
  paid: number;
  hasStarted: boolean;
  /** مجموع تحويلات لسه ما اتراجعتش */
  pendingTransfer: number;
  /** صاحب المنشأة بس هو اللي يقدر يرجّع فلوس */
  canRefund: boolean;
  /** نفس المحفظة والرقم اللي العميل دفع منهم */
  refundHint: RefundHint;
};

type RefundMode = "" | "full" | "partial" | "none";

const egp = (n: number) => `${n.toLocaleString("ar-EG")} جنيه`;
const field =
  "rounded-lg border border-white/10 bg-[#080f0c] px-3 py-2 text-sm text-white outline-none focus:border-green-500";

export default function BookingActions({
  bookingId,
  status,
  remaining,
  paid,
  hasStarted,
  pendingTransfer,
  canRefund,
  refundHint,
}: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [panel, setPanel] = useState<null | "cash" | "cancel">(null);

  const [amount, setAmount] = useState(String(remaining));

  const [reason, setReason] = useState("");
  const [refundMode, setRefundMode] = useState<RefundMode>("");
  const [refundAmount, setRefundAmount] = useState(String(paid));
  const [method, setMethod] = useState<RefundMethod>(refundHint.method);

  const active = status === "PENDING" || status === "CONFIRMED";
  // المتبقي بيتحصّل لحد ما يتسدّد (حتى لو الحجز مكتمل أو «لم يحضر»، العميل لسه عليه الفلوس)
  const canCollect =
    remaining > 0 && (active || status === "COMPLETED" || status === "NO_SHOW");
  if (!active && !canCollect) return null;

  function run(fn: () => Promise<{ error?: string }>) {
    setError("");
    startTransition(async () => {
      const res = await fn();
      if (res.error) setError(res.error);
      else setPanel(null);
    });
  }

  const refundChosen = paid <= 0 || refundMode !== "" || !canRefund;
  const partialValue = Number(refundAmount);
  const partialOk =
    refundMode !== "partial" ||
    (Number.isFinite(partialValue) && partialValue > 0 && partialValue <= paid);
  const canSubmitCancel = reason.trim().length >= 3 && refundChosen && partialOk;

  function submitCancel() {
    const mode = paid > 0 && canRefund && refundMode ? refundMode : "none";
    run(() =>
      cancelBooking(bookingId, {
        reason,
        refund:
          mode === "none"
            ? { mode }
            : {
              mode,
              method,
              amount: mode === "partial" ? partialValue : undefined,
            },
      }),
    );
  }

  const btn =
    "cursor-pointer rounded-lg px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {canCollect && (
          <button
            type="button"
            disabled={pending}
            onClick={() => setPanel((p) => (p === "cash" ? null : "cash"))}
            className={`${btn} bg-green-500 text-black hover:bg-green-400`}
          >
            تحصيل كاش
          </button>
        )}
        {status === "CONFIRMED" && hasStarted && remaining <= 0 && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => completeBooking(bookingId))}
            className={`${btn} border border-green-500/30 bg-green-500/10 text-green-400 hover:bg-green-500/20`}
          >
            اكتمل
          </button>
        )}
        {status === "CONFIRMED" && hasStarted && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => markNoShow(bookingId))}
            className={`${btn} border border-white/10 text-zinc-300 hover:bg-white/5`}
          >
            لم يحضر
          </button>
        )}
        {active && remaining > 0 && (
          <button
            type="button"
            disabled={pending}
            onClick={() => setPanel((p) => (p === "cancel" ? null : "cancel"))}
            className={`${btn} border border-red-500/30 text-red-400 hover:bg-red-500/10`}
          >
            إلغاء
          </button>
        )}
      </div>

      {panel === "cash" && (
        <div className="flex items-center gap-2">
          <input
            type="number"
            dir="ltr"
            min={1}
            max={remaining}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`w-28 ${field}`}
          />
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => collectCash(bookingId, Number(amount)))}
            className={`${btn} bg-green-500 text-black hover:bg-green-400`}
          >
            {pending ? "..." : "تأكيد"}
          </button>
        </div>
      )}

      {active && remaining > 0 && panel === "cancel" && (
        <div className="space-y-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-300">
              سبب الإلغاء (مطلوب)
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={300}
              rows={2}
              placeholder="مثال: العميل اعتذر / الملعب اتقفل للصيانة"
              className={`w-full ${field}`}
            />
            <p className="text-xs text-zinc-500">
              السبب بيظهر للعميل في صفحة حالة حجزه.
            </p>
          </div>

          {pendingTransfer > 0 && (
            <p className="rounded-lg bg-yellow-500/10 p-3 text-xs leading-6 text-yellow-300">
              فيه تحويل بقيمة {egp(pendingTransfer)} لسه ما اتراجعش. هيتقفل كـ«مرفوض».
              لو العميل حوّل فعلًا، رجّع له فلوسه بنفسك (الرقم والمبلغ فاضلين في صفحة
              المدفوعات).
            </p>
          )}

          {paid > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-zinc-300">
                العميل دفع {egp(paid)}. رجّعتله فلوس؟
              </p>

              {canRefund ? (
                <div className="space-y-2 text-sm text-zinc-300">
                  {(
                    [
                      ["full", `رجّعت له كل المدفوع (${egp(paid)})`],
                      ["partial", "رجّعت له جزء منه"],
                      ["none", "مرجّعتش حاجة (المقدم فضل معايا)"],
                    ] as const
                  ).map(([value, label]) => (
                    <label key={value} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`refund-${bookingId}`}
                        checked={refundMode === value}
                        onChange={() => setRefundMode(value)}
                      />
                      {label}
                    </label>
                  ))}

                  {(refundMode === "full" || refundMode === "partial") && (
                    <div className="space-y-2">
                      <p className="text-xs leading-6 text-zinc-400">
                        السيستم مش بيحوّل فلوس. الرجوع بتعمله إنت من تطبيق المحفظة، وهنا
                        بنسجّل بس إنه اتعمل.
                        {refundHint.phone && (
                          <>
                            {" "}الرقم اللي العميل حوّل منه:{" "}
                            <span dir="ltr" className="font-bold text-zinc-200">
                              {refundHint.phone}
                            </span>
                          </>
                        )}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        {refundMode === "partial" && (
                          <input
                            type="number"
                            dir="ltr"
                            min={1}
                            max={paid}
                            value={refundAmount}
                            onChange={(e) => setRefundAmount(e.target.value)}
                            className={`w-28 ${field}`}
                          />
                        )}
                        <select
                          value={method}
                          onChange={(e) => setMethod(e.target.value as RefundMethod)}
                          className={field}
                        >
                          {REFUND_METHODS.map((m) => (
                            <option key={m} value={m}>
                              رجّعته بـ {REFUND_METHOD_LABELS[m]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-zinc-400">
                  رجوع الفلوس للعميل وتسجيله بيتم من صاحب المنشأة بعد الإلغاء.
                </p>
              )}
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending || !canSubmitCancel}
              onClick={submitCancel}
              className={`${btn} bg-red-500 text-white hover:bg-red-400`}
            >
              {pending ? "..." : "تأكيد الإلغاء"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setPanel(null)}
              className={`${btn} border border-white/10 text-zinc-300 hover:bg-white/5`}
            >
              رجوع
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-lg bg-red-500/10 p-2 text-xs text-red-400">{error}</p>
      )}
    </div>
  );
}
