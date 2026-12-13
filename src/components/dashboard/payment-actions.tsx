"use client";

import { reviewPayment } from "@/app/dashboard/payments/action";
import { useState, useTransition } from "react";

export default function PaymentActions({ paymentId }: { paymentId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function run(action: "confirm" | "reject") {
    if (
      action === "reject" &&
      !confirm("هترفض التحويل وتلغي الحجز. متأكد؟")
    ) {
      return;
    }
    setError("");
    startTransition(async () => {
      const res = await reviewPayment(paymentId, action);
      if (res.error) setError(res.error);
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => run("confirm")}
          className="flex-1 cursor-pointer rounded-xl bg-green-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-green-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "..." : "وصل، أكّد الحجز"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => run("reject")}
          className="cursor-pointer rounded-xl border border-red-500/30 px-4 py-2.5 text-sm font-bold text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          رفض
        </button>
      </div>
      {error && (
        <p className="rounded-xl bg-red-500/10 p-3 text-xs leading-6 text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}