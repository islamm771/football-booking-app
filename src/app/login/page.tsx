"use client";

import SiteHeader from "@/components/site-header";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#080f0c] px-4 py-3 text-white outline-none placeholder:text-zinc-600 focus:border-green-500";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const registered = searchParams.get("registered");

  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(formData: FormData) {
    setPending(true);
    setError("");

    try {
      const result = await signIn("credentials", {
        email: String(formData.get("email") ?? ""),
        password: String(formData.get("password") ?? ""),
        redirect: false,
      });

      if (!result || result.error) {
        setError("البريد الإلكتروني أو كلمة المرور غير صحيحة");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("حدث خطأ أثناء تسجيل الدخول");
    } finally {
      setPending(false);
    }
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#080f0c] text-white">
      <SiteHeader />

      <div className="mx-auto flex max-w-lg items-center px-6 py-12 sm:py-20">
        <div className="w-full rounded-2xl border border-white/10 bg-[#111b15] p-6 sm:p-8">
          <h1 className="text-3xl font-black">تسجيل الدخول</h1>
          <p className="mt-2 text-sm text-zinc-400">
            ادخل على لوحة التحكم الخاصة بمنشأتك.
          </p>

          {registered && (
            <p className="mt-5 rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-400">
              تم التسجيل. تقدر تسجل دخول، والمنشأة هتتفعل بعد مراجعة الإدارة.
            </p>
          )}

          <form action={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-zinc-300"
              >
                البريد الإلكتروني
              </label>
              <input
                id="email"
                name="email"
                type="email"
                dir="ltr"
                required
                autoComplete="email"
                placeholder="name@example.com"
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-medium text-zinc-300"
              >
                كلمة المرور
              </label>
              <input
                id="password"
                name="password"
                type="password"
                dir="ltr"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                className={inputClass}
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="w-full cursor-pointer rounded-xl bg-green-500 py-4 font-bold text-black transition hover:bg-green-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "جاري الدخول..." : "دخول"}
            </button>
          </form>

          <div className="mt-6 border-t border-white/10 pt-6 text-center text-sm text-zinc-400">
            منشأة جديدة؟{" "}
            <Link
              href="/register"
              className="font-semibold text-green-400 hover:text-green-300"
            >
              سجل منشأتك
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}