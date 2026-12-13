
import { getMapEmbedUrl } from "@/lib/maps";
import { prisma } from "@/lib/prisma";
import { formatMinutes } from "@/lib/utils";
import Link from "next/link";
import { notFound } from "next/navigation";

const days = [
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];

type FieldPageProps = {
  params: Promise<{ id: string }>;
};

export default async function FieldDetailsPage({
  params,
}: FieldPageProps) {
  const { id } = await params;

  const field = await prisma.field.findFirst({
    where: {
      id,
      isActive: true,
      tenant: {
        is: {
          status: "ACTIVE",
        },
      },
    },
    select: {
      id: true,
      name: true,
      type: true,
      attributes: true,
      minDurationMinutes: true,
      durationStepMinutes: true,
      tenant: {
        select: {
          name: true,
          city: true,
          address: true,
          phone: true,
        },
      },
      availabilityRules: {
        orderBy: {
          dayOfWeek: "asc",
        },
      },
      address: true,
      mapsUrl: true,
    },
  });

  if (!field) notFound();

  const embedUrl = field.mapsUrl ? await getMapEmbedUrl(field.mapsUrl) : null;

  console.log(embedUrl);

  return (
    <main dir="rtl" className="min-h-screen bg-[#080f0c] text-white">
      {/* Navbar */}
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link href="/" className="text-2xl font-black text-green-400">
            ملعب<span className="text-white">ك</span>
          </Link>

          <Link
            href="/"
            className="text-sm text-zinc-400 hover:text-white"
          >
            العودة للرئيسية
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-12">
        {/* Breadcrumb */}
        <div className="mb-8 text-sm text-zinc-500">
          <Link href="/" className="hover:text-green-400">
            الرئيسية
          </Link>
          <span className="mx-2">/</span>
          <span className="text-white">{field.name}</span>
        </div>

        <div className="grid gap-10 lg:grid-cols-3">
          {/* Main Details */}
          <div className="space-y-8 lg:col-span-2">
            <div className="flex h-72 items-center justify-center rounded-xl border border-white/10 bg-linear-to-br from-green-900 to-green-700 md:h-96">
              <div className="relative flex h-64 w-[85%] items-center justify-center rounded-xl border-2 border-white/40">
                <div className="absolute inset-y-0 left-1/2 border-l-2 border-white/40" />
                <div className="h-28 w-28 rounded-full border-2 border-white/40" />
                <span className="absolute text-5xl">⚽</span>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-black">{field.name}</h1>
                <span className="rounded-lg bg-green-500/10 px-3 py-1 text-sm text-green-400">
                  متاح للحجز
                </span>
              </div>

              <p className="mt-3 text-zinc-400">
                {field.tenant.name}
                {field.tenant.city && ` • ${field.tenant.city}`}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-[#111b15] p-5">
                <p className="text-sm text-zinc-500">نوع الملعب</p>
                <p className="mt-2 font-bold">
                  {field.type || "كرة قدم"}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#111b15] p-5">
                <p className="text-sm text-zinc-500">أقل مدة للحجز</p>
                <p className="mt-2 font-bold">
                  {field.minDurationMinutes} دقيقة
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#111b15] p-5">
                <p className="text-sm text-zinc-500">خطوة المدة</p>
                <p className="mt-2 font-bold">
                  {field.durationStepMinutes} دقيقة
                </p>
              </div>
            </div>

            {/* Location */}
            <section className="rounded-xl border border-white/10 bg-[#111b15] p-6">
              <h2 className="text-xl font-bold">معلومات الموقع</h2>

              <p className="mt-4 text-zinc-400">
                📍 {field.address || field.tenant.address || "العنوان غير متوفر"}
              </p>

              <p className="mt-2 text-zinc-400">
                🏙️ {field.tenant.city || "المدينة غير محددة"}
              </p>

              {field.tenant.phone && (
                <p className="mt-2 text-zinc-400">📞 {field.tenant.phone}</p>
              )}

              {embedUrl && (
                <div className="mt-5 overflow-hidden rounded-xl border border-white/10">
                  <iframe
                    src={embedUrl}
                    title={`موقع ${field.name} على الخريطة`}
                    className="h-72 w-full md:h-80"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                </div>
              )}

              {field.mapsUrl && (
                <a
                  href={field.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-2 rounded-xl border border-green-500/30 bg-green-500/10 px-4 py-2.5 text-sm font-bold text-green-400 transition hover:bg-green-500/20"
                >
                  افتح على جوجل ماب ↗
                </a>
              )}
            </section>

          </div>

          {/* Booking Card */}
          <aside>
            <div className="sticky top-8 space-y-8">
              <div className="rounded-xl border border-white/10 bg-[#111b15] p-6">
                <h2 className="text-xl font-bold">احجز الملعب</h2>

                <p className="mt-3 text-sm leading-7 text-zinc-400">
                  اختار اليوم والوقت المناسب ليك وشوف المواعيد المتاحة.
                </p>

                <div className="my-6 border-t border-white/10" />

                <div className="flex justify-between text-sm">
                  <span className="text-zinc-400">أقل مدة للحجز</span>
                  <span>{field.minDurationMinutes} دقيقة</span>
                </div>

                <Link
                  href={`/fields/${field.id}/book`}
                  className="mt-6 block rounded-xl bg-green-500 py-4 text-center font-bold text-black transition hover:bg-green-400"
                >
                  اختار موعد الحجز
                </Link>

                <p className="mt-4 text-center text-xs text-zinc-500">
                  المواعيد والأسعار يتم تأكيدها قبل الحجز.
                </p>
              </div>
              {/* Availability */}
              <section className="rounded-xl border border-white/10 bg-[#111b15] p-6">
                <h2 className="text-xl font-bold">مواعيد العمل الأسبوعية</h2>

                <div className="mt-5 space-y-3">
                  {days.map((day, index) => {
                    const rules = field.availabilityRules.filter(
                      (rule) => rule.dayOfWeek === index
                    );

                    return (
                      <div
                        key={day}
                        className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-3 last:border-0"
                      >
                        <span className="font-medium">{day}</span>

                        {rules.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {rules.map((rule) => (
                              <span
                                key={rule.id}
                                className="rounded-lg bg-green-500/10 px-3 py-1.5 text-sm text-green-400"
                              >
                                {formatMinutes(rule.opensAtMin)}
                                {" - "}
                                {formatMinutes(rule.closesAtMin)}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-sm text-zinc-500">
                            مغلق
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
