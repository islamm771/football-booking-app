"use client";

import { updateSettings, type SettingsState } from "@/app/dashboard/settings/actions";
import FormInput from "@/components/ui/form-input";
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

export default function SettingsForm({ defaults, readOnly }: Props) {
  const [state, formAction, pending] = useActionState(updateSettings, {} as SettingsState);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-8">
      <div className="space-y-5">
        <h3 className="text-sm font-bold text-green-400">العنوان والتواصل</h3>

        <FormInput
          name="city"
          label="المدينة"
          value={defaults.city}
          error={fe.city}
          disabled={readOnly}
          placeholder="مثال: الإسكندرية"
        />

        <FormInput
          name="address"
          label="عنوان المنشأة"
          value={defaults.address}
          error={fe.address}
          disabled={readOnly}
          placeholder="مثال: شارع ... بجوار ..."
          hint="بيظهر للعميل في صفحة الحجز."
        />

        <FormInput
          name="phone"
          label="رقم التواصل"
          value={defaults.phone}
          error={fe.phone}
          disabled={readOnly}
          dir="ltr"
          type="tel"
          placeholder="01xxxxxxxxx"
        />
      </div>

      <div className="space-y-5">
        <h3 className="text-sm font-bold text-green-400">أرقام استلام المقدم</h3>
        <p className="text-xs leading-6 text-zinc-500">
          العميل بيحوّل 25% من سعر الحجز على واحد من الأرقام دي. أضف رقم واحد على
          الأقل، وأي رقم تسيبه فاضي مش هيظهر للعميل.
        </p>

        <FormInput
          name="instapayNumber"
          label="إنستا باي"
          value={defaults.instapayNumber}
          error={fe.instapayNumber}
          disabled={readOnly}
          dir="ltr"
          placeholder="01xxxxxxxxx أو name@instapay"
        />

        <FormInput
          name="vodafoneCashNumber"
          label="فودافون كاش"
          value={defaults.vodafoneCashNumber}
          error={fe.vodafoneCashNumber}
          disabled={readOnly}
          dir="ltr"
          type="tel"
          placeholder="010xxxxxxxx"
        />

        <FormInput
          name="orangeCashNumber"
          label="أورانج كاش"
          value={defaults.orangeCashNumber}
          error={fe.orangeCashNumber}
          disabled={readOnly}
          dir="ltr"
          type="tel"
          placeholder="012xxxxxxxx"
        />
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