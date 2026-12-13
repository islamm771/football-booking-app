import FieldForm from "@/components/fields/field-form";
import { requireActivePage } from "@/lib/tenant-guards";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createField } from "../actions";

export default async function NewFieldPage() {
  const { role } = await requireActivePage();
  if (role !== "OWNER") redirect("/dashboard/fields");

  return (
    <section className="">
      <Link
        href="/dashboard/fields"
        className="mb-4 inline-block text-sm text-zinc-400 transition hover:text-white"
      >
        ← الملاعب
      </Link>

      <div className="rounded-2xl border border-white/10 bg-[#111b15] p-6 sm:p-8">
        <h2 className="text-2xl font-black">ملعب جديد</h2>
        <p className="mt-2 text-sm text-zinc-400">
          ضيف بيانات الملعب الأساسية.
        </p>

        <div className="mt-6">
          <FieldForm action={createField} submitLabel="إنشاء الملعب" />
        </div>

        <p className="mt-6 border-t border-white/10 pt-4 text-xs text-zinc-500">
          بعد الإنشاء هتحدد مواعيد العمل والأسعار.
        </p>
      </div>
    </section>
  );
}