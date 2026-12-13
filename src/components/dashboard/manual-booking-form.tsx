"use client";

import {
  createManualBooking,
  type BookingsState,
} from "@/app/dashboard/bookings/actions";
import { useActionState, useRef, useState } from "react";
import { Button } from "../ui/button";
import FormInput from "../ui/form-input";

type Props = {
  date: string;
  fields: { id: string; name: string }[];
};

const durations = [60, 90, 120, 150, 180, 240];

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#080f0c] px-4 py-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-green-500 disabled:opacity-60";

const labelClass = "mb-2 block text-sm font-medium text-zinc-300";


export default function ManualBookingForm({ date, fields }: Props) {
  const [open, setOpen] = useState(false);

  const [state, formAction, pending] = useActionState(createManualBooking, {} as BookingsState,);

  const formRef = useRef<HTMLFormElement>(null);

  const resetForm = () => {
    formRef.current?.reset();
    setOpen(false);
  };

  if (!open) {
    return (
      <Button
        type="button"
        variant="solid"
        size="lg"
        onClick={() => setOpen(true)}
      >
        + حجز يدوي
      </Button>
    );
  }

  return (
    <form
      ref={formRef}
      action={async (formData) => {
        const result = await createManualBooking({} as BookingsState, formData);
        if (result.ok) {
          resetForm();
        }
      }}
      className="space-y-4 rounded-2xl border border-white/10 bg-[#111b15] p-5"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold">حجز يدوي</h3>

        <button
          type="button"
          onClick={() => setOpen(false)}
          className="cursor-pointer text-sm text-zinc-400 hover:text-white"
        >
          إغلاق
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <div>
          <label htmlFor="m-field" className={labelClass}>
            الملعب
          </label>

          <select id="m-field" name="fieldId" className={inputClass} required>
            {fields.map((field) => (
              <option key={field.id} value={field.id}>
                {field.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <FormInput
            id="m-date"
            name="date"
            label="التاريخ"
            type="date"
            value={date}
            required
          />
        </div>

        <div>
          <FormInput
            id="m-time"
            name="time"
            label="وقت البداية"
            type="time"
            dir="ltr"
            value="18:00"
            required
          />
        </div>

        <div>
          <label htmlFor="m-dur" className={labelClass}>
            المدة
          </label>

          <select
            id="m-dur"
            name="durationMin"
            defaultValue={60}
            className={inputClass}
          >
            {durations.map((duration) => (
              <option key={duration} value={duration}>
                {duration % 60 === 0
                  ? `${duration / 60} ساعة`
                  : `${Math.floor(duration / 60)} ساعة ونص`}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormInput
          id="m-name"
          name="customerName"
          label="اسم العميل"
          required
        />

        <FormInput
          id="m-phone"
          name="customerPhone"
          label="رقم الموبايل"
          type="tel"
          dir="ltr"
          placeholder="01xxxxxxxxx"
          required
        />

        <FormInput
          id="m-price"
          name="price"
          label="السعر (اختياري)"
          type="number"
          dir="ltr"
          min={0}
          step="0.01"
          placeholder="بيتحسب أوتوماتيك لو فاضي"
        />

        <FormInput
          id="m-paid"
          name="paidNow"
          label="مدفوع كاش دلوقتي (اختياري)"
          type="number"
          dir="ltr"
          min={0}
          step="0.01"
          placeholder="0"
        />
      </div>

      {state.error && (
        <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-400">
          {state.error}
        </p>
      )}

      <Button
        type="submit"
        variant="solid"
        size="lg"
        disabled={pending}
        className="w-full sm:w-auto"
      >
        {pending ? "جاري الحجز..." : "احجز"}
      </Button>
    </form>
  );
}