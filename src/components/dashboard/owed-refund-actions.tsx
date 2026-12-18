"use client";

import { closeRefundCase } from "@/app/dashboard/bookings/actions";
import { useState, useTransition } from "react";

type Props = { bookingId: string };

const field =
  "rounded-lg border border-white/10 bg-[#080f0c] px-3 py-2 text-sm text-white outline-none focus:border-green-500";

/** قفل الحالة من غير استرداد مسجّل (التحويل ما وصلش / رجّعتها بره السيستم / هحتفظ بالمقدم) */
export default function OwedRefundActions({ bookingId }: Props) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  function submit() {
    setError("");
    startTransition(async () => {
      const res = await closeRefundCase(bookingId, note);
      if (res.error) setError(res.error);
      else setOpen(false);
    });
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="cursor-pointer rounded-lg border border-white/10 px-3 py-1.5 text-xs font-bold text-zinc-300 hover:bg-white/5"
      >
        قفل الحالة (مفيش حاجة تتردّ)
      </button>

      {open && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder="ملاحظة: التحويل ما وصلش / رجّعتها بره / غرامة إلغاء..."
            className={`w-full sm:w-80 ${field}`}
          />
          <button
            type="button"
            disabled={pending}
            onClick={submit}
            className="cursor-pointer rounded-lg bg-green-500 px-3 py-2 text-xs font-bold text-black hover:bg-green-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "..." : "تأكيد القفل"}
          </button>
        </div>
      )}

      {error && (
        <p className="rounded-lg bg-red-500/10 p-2 text-xs text-red-400">{error}</p>
      )}
    </div>
  );
}
