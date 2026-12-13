"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function PaymentsSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = useState(params.get("q") ?? "");

  // debounce: ميبحثش مع كل حرف
  useEffect(() => {
    const t = setTimeout(() => {
      const current = params.get("q") ?? "";
      if (value.trim() === current) return;

      const next = new URLSearchParams(params.toString());
      if (value.trim()) next.set("q", value.trim());
      else next.delete("q");

      router.replace(`${pathname}${next.size ? `?${next}` : ""}`);
    }, 400);
    return () => clearTimeout(t);
  }, [value, params, pathname, router]);

  return (
    <div className="relative">
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="ابحث بالاسم أو رقم الموبايل أو رقم العملية أو الملعب..."
        className="w-full rounded-xl border border-white/10 bg-[#111b15] px-4 py-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-green-500"
      />
      {value && (
        <button
          type="button"
          onClick={() => setValue("")}
          className="absolute left-3 top-1/2 -translate-y-1/2 cursor-pointer text-xs text-zinc-400 hover:text-white"
        >
          مسح
        </button>
      )}
    </div>
  );
}