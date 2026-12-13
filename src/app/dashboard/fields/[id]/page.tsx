import FieldForm from "@/components/fields/field-form";
import WeeklyHoursForm from "@/components/fields/weekly-hours-form";
import { getField } from "@/lib/fields/queries";
import { requireActivePage } from "@/lib/tenant-guards";
import { DAYS, formatRange, toHHmm } from "@/lib/time";
import Link from "next/link";
import { notFound } from "next/navigation";
import { saveWeeklyHours, updateField } from "../actions";

type Props = { params: Promise<{ id: string }> };

const card = "rounded-2xl border border-white/10 bg-[#111b15] p-6 sm:p-8";

export default async function FieldDetailsPage({ params }: Props) {
  const { id } = await params;
  const { tenantId, role } = await requireActivePage();

  // tenantId in the query: a field of another tenant is simply "not found"
  const field = await getField(tenantId, id);
  if (!field) notFound();

  const isOwner = role === "OWNER";

  // One window per day in the UI (the schema allows several).
  const hoursByDay = new Map(
    field.availabilityRules.map((r) => [r.dayOfWeek, r]),
  );
  const initialHours = Object.fromEntries(
    DAYS.map((d) => {
      const r = hoursByDay.get(d.value);
      return [
        d.value,
        {
          enabled: !!r,
          open: r ? toHHmm(r.opensAtMin) : "16:00",
          close: r ? toHHmm(r.closesAtMin) : "00:00",
        },
      ];
    }),
  );

  const checklist = [
    { ok: field.isActive, label: "الملعب مفعّل" },
    { ok: field.availabilityRules.length > 0, label: "مواعيد العمل محددة" },
    { ok: field.pricePerHour !== null, label: "سعر الساعة محدد" },
  ];

  return (
    <section className="space-y-6">
      <div>
        <Link
          href="/dashboard/fields"
          className="mb-3 inline-block text-sm text-zinc-400 transition hover:text-white"
        >
          ← الملاعب
        </Link>
        <h2 className="text-3xl font-black">{field.name}</h2>

        <ul className="mt-4 flex flex-wrap gap-2 text-xs">
          {checklist.map((c) => (
            <li
              key={c.label}
              className={`rounded-full px-3 py-1 font-bold ${c.ok
                ? "bg-green-500/10 text-green-400"
                : "bg-yellow-500/10 text-yellow-400"
                }`}
            >
              {c.ok ? "✓" : "•"} {c.label}
            </li>
          ))}
        </ul>
      </div>

      {/* ── Details ── */}
      <div className={card}>
        <h3 className="mb-5 text-xl font-bold">بيانات الملعب</h3>
        {isOwner ? (
          <div className="">
            <FieldForm
              action={updateField.bind(null, field.id)}
              submitLabel="حفظ التعديلات"
              defaults={{
                name: field.name,
                type: field.type,
                minDurationMinutes: field.minDurationMinutes,
                durationStepMinutes: field.durationStepMinutes,
                pricePerHour: field.pricePerHour?.toString() ?? null,
                isActive: field.isActive,
                address: field.address,
                mapsUrl: field.mapsUrl,
              }}
            />
          </div>
        ) : (
          <p className="text-sm text-zinc-300">
            {field.type ?? "—"} · {field.pricePerHour?.toString() ?? "—"} / ساعة
            · أقل مدة حجز {field.minDurationMinutes} دقيقة
          </p>
        )}
      </div>

      {/* ── Weekly hours ── */}
      <div className={card}>
        <h3 className="mb-5 text-xl font-bold">مواعيد العمل الأسبوعية</h3>
        {isOwner ? (
          <WeeklyHoursForm
            action={saveWeeklyHours.bind(null, field.id)}
            initial={initialHours}
          />
        ) : (
          <ul className="space-y-2 text-sm">
            {DAYS.map((d) => {
              const r = hoursByDay.get(d.value);
              return (
                <li
                  key={d.value}
                  className="flex items-center justify-between rounded-xl bg-[#080f0c] px-4 py-3"
                >
                  <span className="text-zinc-300">{d.label}</span>
                  {r ? (
                    <span className="font-semibold text-green-400">
                      {formatRange(r.opensAtMin, r.closesAtMin)}
                    </span>
                  ) : (
                    <span className="text-zinc-500">مغلق</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}