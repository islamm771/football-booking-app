"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/dashboard", label: "الرئيسية", exact: true },
  { href: "/dashboard/bookings", label: "الحجوزات", exact: false },
  { href: "/dashboard/payments", label: "التحويلات", exact: false },
  { href: "/dashboard/fields", label: "الملاعب", exact: false },
  { href: "/dashboard/settings", label: "الإعدادات", exact: false },
];

export default function DashboardNav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-2 overflow-x-auto border-b border-white/10 pb-4">
      {links.map((l) => {
        const active = l.exact
          ? pathname === l.href
          : pathname.startsWith(l.href);

        return (
          <Link
            key={l.href}
            href={l.href}
            className={cn(
              "shrink-0 rounded-xl px-4 py-2 text-sm font-bold transition",
              active
                ? "bg-green-500 text-black"
                : "text-zinc-400 hover:bg-white/5 hover:text-white",
            )}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}