"use client";

import {
  cancelBooking,
  collectCash,
  markNoShow,
} from "@/app/dashboard/bookings/actions";
import { useState, useTransition } from "react";

type Props = {
  bookingId: string;
  status: string;
  remaining: number;
  paid: number;
  hasStarted: boolean;
};

export default function BookingActions({
  bookingId,
  status,
  remaining,
  paid,
  hasStarted,
}: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [amount, setAmount] = useState(String(remaining));
  const [showCash, setShowCash] = useState(false);

  const active = status === "PENDING" || status === "CONFIRMED";
  if (!active) return null;

  function run(fn: () => Promise<{ error?: string }>) {
    setError("");
    startTransition(async () => {
      const res = await fn();
      if (res.error) setError(res.error);
      else setShowCash(false);
    });
  }

  function onCancel() {
    const msg =
      paid > 0
        ? `العميل دفع ${paid} جنيه. لو لغيت لازم ترجّعله فلوسه بنفسك. متأكد؟`
        : "هتلغي الحجز ده. متأكد؟";
    if (confirm(msg)) run(() => cancelBooking(bookingId));
  }

  const btn =
    "cursor-pointer rounded-lg px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {remaining > 0 && (
          <button
            type="button"
            disabled={pending}
            onClick={() => setShowCash((v) => !v)}
            className={`${btn} bg-green-500 text-black hover:bg-green-400`}
          >
            تحصيل كاش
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
        <button
          type="button"
          disabled={pending}
          onClick={onCancel}
          className={`${btn} border border-red-500/30 text-red-400 hover:bg-red-500/10`}
        >
          إلغاء
        </button>
      </div>

      {showCash && (
        <div className="flex items-center gap-2">
          <input
            type="number"
            dir="ltr"
            min={1}
            max={remaining}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-28 rounded-lg border border-white/10 bg-[#080f0c] px-3 py-2 text-sm text-white outline-none focus:border-green-500"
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

      {error && (
        <p className="rounded-lg bg-red-500/10 p-2 text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}