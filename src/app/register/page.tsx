"use client";

import SiteHeader from "@/components/site-header";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type RegisterState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#080f0c] px-4 py-3 text-white outline-none placeholder:text-zinc-600 focus:border-green-500";

function Field(props: {
  name: string;
  label: string;
  type?: string;
  dir?: "ltr" | "rtl";
  hint?: string;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  errors?: string[];
}) {
  const hasError = !!props.errors?.length;

  return (
    <div>
      <label
        htmlFor={props.name}
        className="mb-2 block text-sm font-medium text-zinc-300"
      >
        {props.label}
      </label>
      <input
        id={props.name}
        name={props.name}
        type={props.type ?? "text"}
        dir={props.dir}
        required={props.required ?? true}
        autoComplete={props.autoComplete}
        placeholder={props.placeholder}
        className={`${inputClass} ${hasError ? "border-red-500/60" : ""}`}
      />
      {props.hint && <p className="mt-1 text-xs text-zinc-500">{props.hint}</p>}
      {props.errors?.map((m) => (
        <p key={m} className="mt-1 text-xs text-red-400">
          {m}
        </p>
      ))}
    </div>
  );
}

export default function RegisterPage() {
  const [pending, setPending] = useState(false);
  const [state, setState] = useState<RegisterState>({});
  const router = useRouter();

  async function handleSubmit(formData: FormData) {
    setPending(true);
    setState({});

    try {
      const response = await fetch("/api/register", {
        method: "POST",
        body: formData,
      });

      const result: RegisterState = await response.json();

      if (!response.ok) {
        setState(result);
        return;
      }

      router.push("/login?registered=1");
      router.refresh();
    } catch {
      setState({ error: "حدث خطأ أثناء التسجيل" });
    } finally {
      setPending(false);
    }
  }

  const fe = state.fieldErrors ?? {};

  return (
    <main dir="rtl" className="min-h-screen bg-[#080f0c] text-white">
      <SiteHeader />

      <div className="mx-auto max-w-2xl px-6 py-12">
        <div className="rounded-2xl border border-white/10 bg-[#111b15] p-6 sm:p-8">
          <h1 className="text-3xl font-black">تسجيل منشأة جديدة</h1>
          <p className="mt-2 text-sm text-zinc-400">
            بعد التسجيل، حسابك هيتراجع من الإدارة قبل التفعيل.
          </p>

          <form action={handleSubmit} className="mt-6 space-y-5">
            <h2 className="text-sm font-bold text-green-400">بيانات المنشأة</h2>

            <Field
              name="tenantName"
              label="اسم المنشأة"
              placeholder="مثال: ستاد النصر"
              errors={fe.tenantName}
            />

            <Field
              name="slug"
              label="رابط المنشأة"
              dir="ltr"
              placeholder="my-stadium"
              hint="حروف إنجليزية صغيرة وأرقام وشرطة فقط. مثال: my-stadium"
              errors={fe.slug}
            />

            <Field
              name="city"
              label="المدينة (اختياري)"
              required={false}
              errors={fe.city}
            />

            <div className="border-t border-white/10" />

            <h2 className="text-sm font-bold text-green-400">بيانات صاحب الحساب</h2>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field
                name="ownerName"
                label="اسمك"
                autoComplete="name"
                errors={fe.ownerName}
              />

              <Field
                name="phone"
                label="رقم الهاتف"
                dir="ltr"
                type="tel"
                autoComplete="tel"
                placeholder="01xxxxxxxxx"
                errors={fe.phone}
              />
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field
                name="email"
                label="البريد الإلكتروني"
                type="email"
                dir="ltr"
                autoComplete="email"
                placeholder="name@example.com"
                errors={fe.email}
              />

              <Field
                name="password"
                label="كلمة المرور"
                type="password"
                dir="ltr"
                autoComplete="new-password"
                placeholder="••••••••"
                errors={fe.password}
              />

            </div>


            {state.error && (
              <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-400">
                {state.error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="w-full cursor-pointer rounded-xl bg-green-500 py-4 font-bold text-black transition hover:bg-green-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "جاري التسجيل..." : "تسجيل"}
            </button>
          </form>

          <div className="mt-6 border-t border-white/10 pt-6 text-center text-sm text-zinc-400">
            عندك حساب؟{" "}
            <Link
              href="/login"
              className="font-semibold text-green-400 hover:text-green-300"
            >
              سجل دخول
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}