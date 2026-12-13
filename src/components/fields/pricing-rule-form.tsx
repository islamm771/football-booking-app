"use client";

import type { FormState } from "@/lib/fields/schemas";
import { DAYS } from "@/lib/time";
import { useActionState, useEffect, useRef } from "react";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
};

const input =
  "w-full rounded-xl border border-white/10 bg-[#080f0c] px-3 py-2.5 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-green-500";
const label = "mb-1.5 block text-xs font-medium text-zinc-400";
const errorText = "mt-1 text-xs text-red-400";

export default function PricingRuleForm({ action }: Props) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);
  const formRef = useRef<HTMLFormElement>(null);
  const fe = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-4 rounded-2xl border border-white/10 bg-[#111b15] p-5"
    >
      <h4 className="text-base font-bold">إضافة سعر</h4>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div>
          <label htmlFor="day" className={label}>
            اليوم
          </label>
          <select id="day" name="day" defaultValue="ALL" className={input}>
            <option value="ALL">كل الأيام</option>
            {DAYS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="from" className={label}>
            من
          </label>
          <input
            id="from"
            type="time"
            name="from"
            dir="ltr"
            defaultValue="08:00"
            className={input}
            required
          />
          {fe.from?.map((m) => (
            <p key={m} className={errorText}>
              {m}
            </p>
          ))}
        </div>

        <div>
          <label htmlFor="to" className={label}>
            إلى
          </label>
          <input
            id="to"
            type="time"
            name="to"
            dir="ltr"
            defaultValue="16:00"
            className={input}
            required
          />
          {fe.to?.map((m) => (
            <p key={m} className={errorText}>
              {m}
            </p>
          ))}
        </div>

        <div>
          <label htmlFor="rulePrice" className={label}>
            سعر الساعة
          </label>
          <input
            id="rulePrice"
            type="number"
            name="pricePerHour"
            dir="ltr"
            min={0}
            step="0.01"
            placeholder="300"
            className={input}
            required
          />
          {fe.pricePerHour?.map((m) => (
            <p key={m} className={errorText}>
              {m}
            </p>
          ))}
        </div>

        <div>
          <label htmlFor="priority" className={label}>
            الأولوية
          </label>
          <input
            id="priority"
            type="number"
            name="priority"
            dir="ltr"
            min={0}
            max={100}
            defaultValue={0}
            className={input}
          />
        </div>
      </div>

      <p className="text-xs leading-6 text-zinc-500">
        لما أكتر من سعر ينطبقوا على نفس الوقت، بيتطبق صاحب الأولوية الأعلى.
        للفترات بعد منتصف الليل اكتب وقت نهاية أصغر من البداية (مثال: من 4:00 م
        إلى 2:00 ص).
      </p>

      {state.error && (
        <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-400">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="cursor-pointer rounded-xl bg-green-500 px-5 py-2.5 text-sm font-bold text-black transition hover:bg-green-400 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "جاري الإضافة..." : "إضافة"}
      </button>
    </form>
  );
}