"use client";

import {
  createManualBooking,
  type BookingsState,
} from "@/app/dashboard/bookings/actions";
import { useActionState, useRef, useState } from "react";

type Props = {
  date: string;
  fields: { id: string; name: string }[];
};

const input =
  "w-full rounded-xl border border-white/10 bg-[#080f0c] px-3 py-2.5 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-green-500 [color-scheme:dark]";
const label = "mb-1.5 block text-xs font-medium text-zinc-400";

const durations = [60, 90, 120, 150, 180, 240];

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
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="cursor-pointer rounded-xl bg-green-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-green-400"
      >
        + حجز يدوي
      </button>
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
          <label htmlFor="m-field" className={label}>الملعب</label>
          <select id="m-field" name="fieldId" className={input} required>
            {fields.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="m-date" className={label}>التاريخ</label>
          <input
            id="m-date"
            type="date"
            name="date"
            defaultValue={date}
            className={input}
            required
          />
        </div>
        <div>
          <label htmlFor="m-time" className={label}>وقت البداية</label>
          <input
            id="m-time"
            type="time"
            name="time"
            dir="ltr"
            defaultValue="18:00"
            className={input}
            required
          />
        </div>
        <div>
          <label htmlFor="m-dur" className={label}>المدة</label>
          <select id="m-dur" name="durationMin" defaultValue={60} className={input}>
            {durations.map((d) => (
              <option key={d} value={d}>
                {d % 60 === 0 ? `${d / 60} ساعة` : `${Math.floor(d / 60)} ساعة ونص`}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="m-name" className={label}>اسم العميل</label>
          <input id="m-name" name="customerName" className={input} required />
        </div>
        <div>
          <label htmlFor="m-phone" className={label}>رقم الموبايل</label>
          <input
            id="m-phone"
            name="customerPhone"
            type="tel"
            dir="ltr"
            placeholder="01xxxxxxxxx"
            className={input}
            required
          />
        </div>
        <div>
          <label htmlFor="m-price" className={label}>السعر (اختياري)</label>
          <input
            id="m-price"
            name="price"
            type="number"
            dir="ltr"
            min={0}
            step="0.01"
            placeholder="بيتحسب أوتوماتيك لو فاضي"
            className={input}
          />
        </div>
        <div>
          <label htmlFor="m-paid" className={label}>مدفوع كاش دلوقتي (اختياري)</label>
          <input
            id="m-paid"
            name="paidNow"
            type="number"
            dir="ltr"
            min={0}
            step="0.01"
            placeholder="0"
            className={input}
          />
        </div>
      </div>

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
        {pending ? "جاري الحجز..." : "احجز"}
      </button>
    </form>
  );
}