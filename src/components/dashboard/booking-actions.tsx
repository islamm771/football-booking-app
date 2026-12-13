
"use client";

import {
  cancelBooking,
  collectCash,
  markNoShow,
} from "@/app/dashboard/bookings/actions";
import FormInput from "@/components/ui/form-input";
import { useState, useTransition } from "react";
import { Button } from "../ui/button";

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

      if (res.error) {
        setError(res.error);
      } else {
        setShowCash(false);
      }
    });
  }

  function onCancel() {
    const msg =
      paid > 0
        ? `العميل دفع ${paid} جنيه. لو لغيت لازم ترجّعله فلوسه بنفسك. متأكد؟`
        : "هتلغي الحجز ده. متأكد؟";

    if (confirm(msg)) {
      run(() => cancelBooking(bookingId));
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {remaining > 0 && (
          <Button
            type="button"
            variant="solid"
            size="sm"
            disabled={pending}
            onClick={() => setShowCash((v) => !v)}
          >
            تحصيل كاش
          </Button>
        )}

        {status === "CONFIRMED" && hasStarted && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() => run(() => markNoShow(bookingId))}
          >
            لم يحضر
          </Button>
        )}

        <Button
          type="button"
          variant="danger"
          size="md"
          disabled={pending}
          onClick={onCancel}
        >
          إلغاء
        </Button>
      </div>

      {showCash && (
        <div className="flex items-end gap-2">
          <div className="w-28">
            <FormInput
              name="amount"
              label="المبلغ"
              type="number"
              dir="ltr"
              min={1}
              max={remaining}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#080f0c] px-3 py-2 text-sm text-white outline-none focus:border-green-500"
            />
          </div>

          <Button
            type="button"
            variant="solid"
            size="md"
            disabled={pending || Number(amount) <= 0 || Number(amount) > remaining}
            onClick={() =>
              run(() => collectCash(bookingId, Number(amount)))
            }
          >
            {pending ? "..." : "تأكيد"}
          </Button>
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
