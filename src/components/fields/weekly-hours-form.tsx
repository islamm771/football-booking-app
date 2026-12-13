"use client";

import type { FormState } from "@/lib/fields/schemas";
import { DAYS } from "@/lib/time";
import { useActionState, useState } from "react";

type Row = { enabled: boolean; open: string; close: string };

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  /** keyed by JS day number (0 = Sunday ... 6 = Saturday) */
  initial: Record<number, Row>;
};

const time =
  "rounded-lg border border-white/10 bg-[#111b15] px-3 py-2 text-sm text-white outline-none [color-scheme:dark] focus:border-green-500";

export default function WeeklyHoursForm({ action, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);
  const [rows, setRows] = useState<Record<number, Row>>(initial);

  function update(day: number, patch: Partial<Row>) {
    setRows((r) => ({ ...r, [day]: { ...r[day], ...patch } }));
  }

  function copyFirstEnabledToAll() {
    const source = DAYS.map((d) => rows[d.value]).find((r) => r.enabled);
    if (!source) return;
    setRows(
      Object.fromEntries(
        DAYS.map((d) => [
          d.value,
          { enabled: true, open: source.open, close: source.close },
        ]),
      ),
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        {DAYS.map((d) => {
          const row = rows[d.value];
          return (
            <div
              key={d.value}
              className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 transition ${row.enabled
                ? "border-green-500/20 bg-[#080f0c]"
                : "border-white/5 bg-[#080f0c]/50"
                }`}
            >
              <label className="flex w-28 cursor-pointer items-center gap-3 text-sm font-medium text-zinc-200">
                <input
                  type="checkbox"
                  name={`day_${d.value}_enabled`}
                  checked={row.enabled}
                  onChange={(e) =>
                    update(d.value, { enabled: e.target.checked })
                  }
                  className="size-4 accent-green-500"
                />
                {d.label}
              </label>

              {row.enabled ? (
                <>
                  <span className="text-xs text-zinc-500">من</span>
                  <input
                    type="time"
                    dir="ltr"
                    name={`day_${d.value}_open`}
                    value={row.open}
                    onChange={(e) => update(d.value, { open: e.target.value })}
                    className={time}
                    required
                  />
                  <span className="text-xs text-zinc-500">إلى</span>
                  <input
                    type="time"
                    dir="ltr"
                    name={`day_${d.value}_close`}
                    value={row.close}
                    onChange={(e) =>
                      update(d.value, { close: e.target.value })
                    }
                    className={time}
                    required
                  />
                </>
              ) : (
                <span className="text-xs text-zinc-500">مغلق</span>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-xs leading-6 text-zinc-500">
        لو الإغلاق بعد منتصف الليل اكتب وقت أصغر من الفتح (مثال: من 4:00 م إلى
        2:00 ص).
      </p>

      {state.error && (
        <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-400">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="rounded-xl bg-green-500/10 p-4 text-sm text-green-400">
          تم حفظ المواعيد ✓
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={pending}
          className="cursor-pointer rounded-xl bg-green-500 px-5 py-2.5 text-sm font-bold text-black transition hover:bg-green-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "جاري الحفظ..." : "حفظ المواعيد"}
        </button>
        <button
          type="button"
          onClick={copyFirstEnabledToAll}
          className="cursor-pointer rounded-xl border border-white/10 px-4 py-2.5 text-sm font-bold text-zinc-300 transition hover:bg-white/5 hover:text-white"
        >
          نسخ أول يوم مفعّل لكل الأيام
        </button>
      </div>
    </form>
  );
}