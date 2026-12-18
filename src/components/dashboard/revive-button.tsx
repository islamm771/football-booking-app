"use client";

import { reviveBooking } from "@/app/dashboard/bookings/actions";
import { useState, useTransition } from "react";

type Props = { bookingId: string; amountLabel: string };

export default function ReviveButton({ bookingId, amountLabel }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function submit() {
    setError("");
    startTransition(async () => {
      const res = await reviveBooking(bookingId);
      if (res.error) setError(res.error);
    });
  }

  return (
    <div className="space-y-2">
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="cursor-pointer rounded-lg bg-green-500 px-3 py-2 text-xs font-bold text-black hover:bg-green-400"
        >
          ثبّت الحجز
        </button>
      ) : (
        <div className="space-y-2 rounded-xl border border-green-500/30 bg-green-500/10 p-3">
          <p className="text-xs leading-6 text-green-200">
            ده هيأكّد الحجز ويحسب التحويل ({amountLabel}) كمدفوع. اتأكد إن الفلوس وصلتك
            فعلًا قبل ما تكمّل.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={submit}
              className="cursor-pointer rounded-lg bg-green-500 px-3 py-2 text-xs font-bold text-black hover:bg-green-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "..." : "تأكيد التثبيت"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirming(false)}
              className="cursor-pointer rounded-lg border border-white/10 px-3 py-2 text-xs font-bold text-zinc-300 hover:bg-white/5"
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
