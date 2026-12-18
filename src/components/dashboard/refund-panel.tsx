"use client";

import { refundBooking } from "@/app/dashboard/bookings/actions";
import {
  REFUND_METHODS,
  REFUND_METHOD_LABELS,
  type RefundHint,
  type RefundMethod,
} from "@/lib/payments/methods";
import { useState, useTransition } from "react";

type Props = {
  bookingId: string;
  /** صافي المدفوع (بعد أي استرداد سابق) = أقصى مبلغ ينفع يتردّ */
  refundable: number;
  /** نفس المحفظة والرقم اللي العميل دفع منهم */
  hint: RefundHint;
};

const field =
  "rounded-lg border border-white/10 bg-[#080f0c] px-3 py-2 text-sm text-white outline-none focus:border-green-500";

export default function RefundPanel({ bookingId, refundable, hint }: Props) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [amount, setAmount] = useState(String(refundable));
  const [method, setMethod] = useState<RefundMethod>(hint.method);
  const [note, setNote] = useState("");

  const value = Number(amount);
  const valid = Number.isFinite(value) && value > 0 && value <= refundable;

  function submit() {
    setError("");
    startTransition(async () => {
      const res = await refundBooking(bookingId, { amount: value, method, note });
      if (res.error) setError(res.error);
      else setOpen(false);
    });
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="cursor-pointer rounded-lg border border-purple-500/30 px-3 py-1.5 text-xs font-bold text-purple-300 hover:bg-purple-500/10"
      >
        سجّلت استرداد
      </button>

      {open && (
        <p className="text-xs leading-6 text-zinc-400">
          السيستم مش بيحوّل فلوس. رجّعها إنت من تطبيق المحفظة وبعدين سجّلها هنا.
          {hint.phone && (
            <>
              {" "}الرقم اللي العميل حوّل منه:{" "}
              <span dir="ltr" className="font-bold text-zinc-200">
                {hint.phone}
              </span>
            </>
          )}
        </p>
      )}

      {open && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            dir="ltr"
            min={1}
            max={refundable}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`w-28 ${field}`}
          />
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as RefundMethod)}
            className={field}
          >
            {REFUND_METHODS.map((m) => (
              <option key={m} value={m}>
                {REFUND_METHOD_LABELS[m]}
              </option>
            ))}
          </select>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder="ملاحظة (اختياري)"
            className={`w-44 ${field}`}
          />
          <button
            type="button"
            disabled={pending || !valid}
            onClick={submit}
            className="cursor-pointer rounded-lg bg-purple-500 px-3 py-2 text-xs font-bold text-white hover:bg-purple-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "..." : "تسجيل"}
          </button>
        </div>
      )}

      {error && (
        <p className="rounded-lg bg-red-500/10 p-2 text-xs text-red-400">{error}</p>
      )}
    </div>
  );
}
