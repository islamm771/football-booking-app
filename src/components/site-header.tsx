"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navLinks = [
  { href: "/", label: "الرئيسية" },
  { href: "/#fields", label: "الملاعب" },
  { href: "/#how-it-works", label: "طريقة الحجز" },
];

export default function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="border-b border-white/10">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Link href="/" className="text-2xl font-black text-green-400">
          ملعب<span className="text-white">ك</span>
        </Link>

        <nav className="hidden items-center gap-8 text-sm md:flex">
          {navLinks.map((link) => {
            const active = link.href === "/" && pathname === "/";
            return (
              <Link
                key={link.href}
                href={link.href}
                className={
                  active ? "text-white" : "text-zinc-400 hover:text-white"
                }
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          {pathname !== "/login" && (
            <Link
              href="/login"
              className="text-sm text-zinc-300 hover:text-white"
            >
              تسجيل الدخول
            </Link>
          )}

          {pathname !== "/register" && (
            <Link
              href="/register"
              className="rounded-lg bg-green-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-green-400"
            >
              سجّل منشأتك
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}