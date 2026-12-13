import { listFields } from "@/lib/fields/queries";
import { requireActivePage } from "@/lib/tenant-guards";
import Link from "next/link";

export default async function FieldsPage() {
  const { tenantId, role } = await requireActivePage();
  const fields = await listFields(tenantId);
  const isOwner = role === "OWNER";

  return (
    <section>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h2 className="text-2xl font-black">الملاعب</h2>
        {isOwner && (
          <Link
            href="/dashboard/fields/new"
            className="rounded-xl bg-green-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-green-400"
          >
            + ملعب جديد
          </Link>
        )}
      </div>

      {fields.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#111b15] p-10 text-center text-sm text-zinc-400">
          لسه مفيش ملاعب.{" "}
          {isOwner
            ? "ابدأ بإضافة أول ملعب."
            : "اطلب من صاحب المنشأة إضافة الملاعب."}
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {fields.map((f) => {
            const hasHours = f._count.availabilityRules > 0;
            const hasPricing = f.pricePerHour !== null;
            const ready = f.isActive && hasHours && hasPricing;

            return (
              <li key={f.id}>
                <Link
                  href={`/dashboard/fields/${f.id}`}
                  className="block h-full rounded-2xl border border-white/10 bg-[#111b15] p-5 transition hover:border-green-500/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-bold">{f.name}</p>
                      <p className="mt-1 text-xs text-zinc-400">
                        {[
                          f.type,
                          f.pricePerHour
                            ? `${f.pricePerHour.toString()} / ساعة`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${ready
                        ? "bg-green-500/10 text-green-400"
                        : "bg-yellow-500/10 text-yellow-400"
                        }`}
                    >
                      {ready ? "جاهز للحجز" : "محتاج إعداد"}
                    </span>
                  </div>

                  {!ready && (
                    <ul className="mt-4 space-y-1 text-xs text-zinc-500">
                      {!f.isActive && <li>• الملعب موقوف</li>}
                      {!hasHours && <li>• مواعيد العمل غير محددة</li>}
                      {!hasPricing && <li>• سعر الساعة غير محدد</li>}
                    </ul>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}