"use client";

import { updateSettings, type SettingsState } from "@/app/dashboard/settings/actions";
import { useActionState } from "react";

type Props = {
  readOnly: boolean;
  defaults: {
    address: string | null;
    city: string | null;
    phone: string | null;
    instapayNumber: string | null;
    vodafoneCashNumber: string | null;
    orangeCashNumber: string | null;
  };
};

const input =
  "w-full rounded-xl border border-white/10 bg-[#080f0c] px-4 py-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-green-500 disabled:opacity-60";
const label = "mb-2 block text-sm font-medium text-zinc-300";
const hint = "mt-1 text-xs text-zinc-500";
const errorText = "mt-1 text-xs text-red-400";

export default function SettingsForm({ defaults, readOnly }: Props) {
  const [state, formAction, pending] = useActionState(updateSettings, {} as SettingsState);
  const fe = state.fieldErrors ?? {};

  const field = (
    name: keyof Props["defaults"],
    text: string,
    opts: { placeholder?: string; dir?: "ltr"; hint?: string; type?: string } = {},
  ) => (
    <div>
      <label htmlFor={name} className={label}>
        {text}
      </label>
      <input
        id={name}
        name={name}
        type={opts.type ?? "text"}
        dir={opts.dir}
        disabled={readOnly}
        defaultValue={defaults[name] ?? ""}
        placeholder={opts.placeholder}
        className={input}
      />
      {opts.hint && <p className={hint}>{opts.hint}</p>}
      {fe[name]?.map((m) => (
        <p key={m} className={errorText}>
          {m}
        </p>
      ))}
    </div>
  );

  return (
    <form action={formAction} className="space-y-8">
      <div className="space-y-5">
        <h3 className="text-sm font-bold text-green-400">العنوان والتواصل</h3>
        {field("city", "المدينة", { placeholder: "مثال: الإسكندرية" })}
        {field("address", "عنوان المنشأة", {
          placeholder: "مثال: شارع ... بجوار ...",
          hint: "بيظهر للعميل في صفحة الحجز.",
        })}
        {field("phone", "رقم التواصل", {
          dir: "ltr",
          type: "tel",
          placeholder: "01xxxxxxxxx",
          hint: "بيظهر للعميل لو احتاج يتواصل معاك بخصوص الحجز.",
        })}
      </div>

      <div className="space-y-5">
        <h3 className="text-sm font-bold text-green-400">أرقام استلام المقدم</h3>
        <p className="text-xs leading-6 text-zinc-500">
          العميل بيحوّل 25% من سعر الحجز على واحد من الأرقام دي. أضف رقم واحد على
          الأقل، وأي رقم تسيبه فاضي مش هيظهر للعميل.
        </p>
        {field("instapayNumber", "إنستا باي", {
          dir: "ltr",
          placeholder: "01xxxxxxxxx أو name@instapay",
        })}
        {field("vodafoneCashNumber", "فودافون كاش", {
          dir: "ltr",
          type: "tel",
          placeholder: "010xxxxxxxx",
        })}
        {field("orangeCashNumber", "أورانج كاش", {
          dir: "ltr",
          type: "tel",
          placeholder: "012xxxxxxxx",
        })}
      </div>

      {state.error && (
        <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-400">{state.error}</p>
      )}
      {state.ok && (
        <p className="rounded-xl bg-green-500/10 p-4 text-sm text-green-400">تم الحفظ ✓</p>
      )}

      {!readOnly && (
        <button
          type="submit"
          disabled={pending}
          className="cursor-pointer rounded-xl bg-green-500 px-6 py-3 text-sm font-bold text-black transition hover:bg-green-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "جاري الحفظ..." : "حفظ الإعدادات"}
        </button>
      )}
    </form>
  );
}