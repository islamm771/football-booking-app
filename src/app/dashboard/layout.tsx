import DashboardNav from "@/components/dashboard/dashboard-nav";
import OwnerPushButton from "@/components/dashboard/owner-push-button";
import SignOutButton from "@/components/SignOutButton";
import { requireTenantUser } from "@/lib/tenant";
import Link from "next/link";
import { Suspense } from "react";

const statusBadge = {
  ACTIVE: { label: "مفعّل", className: "bg-green-500/10 text-green-400" },
  PENDING: { label: "قيد المراجعة", className: "bg-yellow-500/10 text-yellow-400" },
  SUSPENDED: { label: "موقوف", className: "bg-red-500/10 text-red-400" },
} as const;

async function DashboardContent({ children }: { children: React.ReactNode }) {
  const { tenant } = await requireTenantUser();
  const badge = statusBadge[tenant.status];

  return (
    <div dir="rtl" className="min-h-screen bg-[#080f0c] text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-6 py-5">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-2xl font-black text-green-400">
              ملعب<span className="text-white">ك</span>
            </Link>

            <span className="hidden h-6 w-px bg-white/10 sm:block" />

            <div className="flex items-center gap-3">
              <h1 className="text-md lg:text-lg font-bold">{tenant.name}</h1>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${badge.className}`}
              >
                {badge.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <OwnerPushButton />
            <SignOutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-8">
        <DashboardNav />

        <div className="mt-6">
          {tenant.status === "PENDING" && (
            <p className="rounded-2xl border border-yellow-500/20 bg-yellow-500/10 p-5 text-sm leading-7 text-yellow-400">
              حسابك قيد المراجعة من إدارة المنصة. هتقدر تستخدم النظام بمجرد
              التفعيل.
            </p>
          )}

          {tenant.status === "SUSPENDED" && (
            <p className="rounded-2xl border border-red-500/20 bg-red-500/10 p-5 text-sm leading-7 text-red-400">
              تم إيقاف هذا الحساب. تواصل مع إدارة المنصة.
            </p>
          )}

          {tenant.status === "ACTIVE" && children}
        </div>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div
          dir="rtl"
          className="flex min-h-screen items-center justify-center bg-[#080f0c] text-zinc-400"
        >
          جاري التحميل...
        </div>
      }
    >
      <DashboardContent>{children}</DashboardContent>
    </Suspense>
  );
}