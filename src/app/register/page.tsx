"use client";

import SiteHeader from "@/components/site-header";
import { Button } from "@/components/ui/button";
import FormInput from "@/components/ui/form-input";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type RegisterState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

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

            <FormInput
              name="tenantName"
              label="اسم المنشأة"
              placeholder="مثال: ستاد النصر"
              error={fe.tenantName}
            />

            <FormInput
              name="slug"
              label="رابط المنشأة"
              dir="ltr"
              placeholder="my-stadium"
              hint="حروف إنجليزية صغيرة وأرقام وشرطة فقط. مثال: my-stadium"
              error={fe.slug}
            />

            <FormInput
              name="city"
              label="المدينة (اختياري)"
              required={false}
              error={fe.city}
            />

            <div className="border-t border-white/10" />

            <h2 className="text-sm font-bold text-green-400">بيانات صاحب الحساب</h2>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <FormInput
                name="ownerName"
                label="اسمك"
                autoComplete="name"
                error={fe.ownerName}
              />

              <FormInput
                name="phone"
                label="رقم الهاتف"
                dir="ltr"
                type="tel"
                autoComplete="tel"
                placeholder="01xxxxxxxxx"
                error={fe.phone}
              />
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <FormInput
                name="email"
                label="البريد الإلكتروني"
                type="email"
                dir="ltr"
                autoComplete="email"
                placeholder="name@example.com"
                error={fe.email}
              />

              <FormInput
                name="password"
                label="كلمة المرور"
                type="password"
                dir="ltr"
                autoComplete="new-password"
                placeholder="••••••••"
                error={fe.password}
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
              size="xl"
              disabled={pending}
              className="w-full sm:w-auto"
            >
              {pending ? "جاري التسجيل..." : "تسجيل"}
            </Button>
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