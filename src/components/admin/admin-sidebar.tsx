
"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { label: "Overview", href: "/admin" },
  { label: "Tenants", href: "/admin/tenants" },
  { label: "Users", href: "/admin/users" },
  { label: "Bookings", href: "/admin/bookings" },
];

export default function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="min-h-screen w-64 shrink-0 border-r border-zinc-800 bg-zinc-900 p-5">
      <h2 className="mb-10 text-xl font-bold">
        Admin Panel
      </h2>

      <nav className="space-y-2">
        {links.map((link) => {
          const isActive =
            link.href === "/admin"
              ? pathname === link.href
              : pathname.startsWith(link.href);

          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "block rounded-lg px-4 py-3 text-sm transition",
                isActive
                  ? "bg-black/40 text-white"
                  : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
