"use client";

import { signOut } from "next-auth/react";

export default function SignOutButton({ dir = "rtl" }: { dir?: "ltr" | "rtl" }) {
  return (
    <button
      onClick={() => signOut({ callbackUrl: "/login" })}
      className="text-sm underline cursor-pointer"
      dir={dir}
    >
      {dir === "rtl" ? "تسجيل الخروج" : "Sign Out"}
    </button>
  );
}
