"use client";

import type { FormState } from "@/lib/fields/schemas";
import { useActionState } from "react";
import FormInput from "../ui/form-input";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  defaults?: {
    name: string;
    type: string | null;
    minDurationMinutes: number;
    durationStepMinutes: number;
    pricePerHour: string | null;
    isActive: boolean;
    address: string | null;
    mapsUrl: string | null;
  };
};

const input =
  "w-full rounded-xl border border-white/10 bg-[#080f0c] px-4 py-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-green-500";
const label = "mb-2 block text-sm font-medium text-zinc-300";
const errorText = "mt-1 text-xs text-red-400";

export default function FieldForm({ action, submitLabel, defaults }: Props) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-5">
      <FormInput
        label="اسم الملعب"
        name="name"
        value={defaults?.name}
        placeholder="مثال: ملعب 1"
        error={fe.name}
        required
      />


      <FormInput
        label="النوع (اختياري)"
        name="type"
        value={defaults?.type}
        placeholder="مثال: خماسي، سباعي..."
        hint="نص حر، اكتب أي تسمية تناسب منشأتك."
        error={fe.type}
      />


      <FormInput
        label="سعر الساعة"
        name="pricePerHour"
        type="number"
        min={1}
        step="0.01"
        dir="ltr"
        value={defaults?.pricePerHour}
        placeholder="180"
        hint="السعر الأساسي في أي وقت، وتقدر تضيف أسعار مختلفة حسب اليوم والوقت."
        error={fe.pricePerHour}
        required
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="durationStepMinutes" className={label}>
            خطوة الحجز
          </label>
          <select
            id="durationStepMinutes"
            name="durationStepMinutes"
            defaultValue={defaults?.durationStepMinutes ?? 30}
            className={input}
          >
            <option value={15}>15 دقيقة</option>
            <option value={30}>30 دقيقة</option>
            <option value={60}>ساعة</option>
          </select>
          {fe.durationStepMinutes?.map((m) => (
            <p key={m} className={errorText}>
              {m}
            </p>
          ))}
        </div>

        <FormInput
          label="أقل مدة حجز (دقيقة)"
          name="minDurationMinutes"
          type="number"
          min={30}
          max={480}
          step={15}
          dir="ltr"
          value={String(defaults?.minDurationMinutes ?? 60)}
          error={fe.minDurationMinutes}
        />
      </div>

      <FormInput
        label="عنوان الملعب"
        name="address"
        value={defaults?.address}
        placeholder="مثال: شارع ... بجوار ..."
        error={fe.address}
      />

      <FormInput
        label="رابط الموقع على جوجل ماب (اختياري)"
        name="mapsUrl"
        dir="ltr"
        value={defaults?.mapsUrl}
        placeholder="https://maps.app.goo.gl/..."
        hint='افتح الملعب على جوجل ماب، اضغط "مشاركة"، وانسخ الرابط هنا.'
        error={fe.mapsUrl}
      />

      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-[#080f0c] px-4 py-3 text-sm text-zinc-300">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={defaults?.isActive ?? true}
          className="size-4 accent-green-500"
        />
        الملعب متاح للحجز
      </label>

      {state.error && (
        <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-400">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="rounded-xl bg-green-500/10 p-4 text-sm text-green-400">
          تم الحفظ ✓
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full cursor-pointer rounded-xl bg-green-500 px-5 py-3 text-sm font-bold text-black transition hover:bg-green-400 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        {pending ? "جاري الحفظ..." : submitLabel}
      </button>
    </form>
  );
}