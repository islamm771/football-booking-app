
import SiteHeader from "@/components/site-header";
import { prisma } from "@/lib/prisma";
import Link from "next/link";

type HomePageProps = {
  searchParams: Promise<{
    search?: string;
  }>;
};

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const search = params.search?.trim() ?? "";

  const fields = await prisma.field.findMany({
    where: {
      isActive: true,
      tenant: {
        is: {
          status: "ACTIVE",
        },
      },
      ...(search && {
        OR: [
          {
            name: {
              contains: search,
              mode: "insensitive",
            },
          },
          {
            tenant: {
              is: {
                name: {
                  contains: search,
                  mode: "insensitive",
                },
              },
            },
          },
          {
            tenant: {
              is: {
                city: {
                  contains: search,
                  mode: "insensitive",
                },
              },
            },
          },
        ],
      }),
    },
    select: {
      id: true,
      name: true,
      type: true,
      minDurationMinutes: true,
      tenant: {
        select: {
          name: true,
          city: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
    take: 12,
  });

  return (
    <main dir="rtl" className="min-h-screen bg-[#080f0c] text-white">
      {/* Navbar */}
      <SiteHeader />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(34,197,94,0.15),transparent_55%)]" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-24 md:grid-cols-2 md:py-32">
          <div>
            <span className="mb-6 inline-flex rounded-full border border-green-500/20 bg-green-500/10 px-4 py-2 text-sm text-green-400">
              ⚽ احجز ملعبك بسهولة
            </span>

            <h1 className="text-4xl font-black leading-tight md:text-6xl">
              لمّ فريقك...
              <br />
              <span className="text-green-400">والملعب علينا!</span>
            </h1>

            <p className="mt-6 max-w-lg text-lg leading-8 text-zinc-400">
              اكتشف ملاعب كرة القدم القريبة منك، اختار الوقت المناسب،
              واحجز ملعبك في دقائق من غير مكالمات ولا انتظار.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="#fields"
                className="rounded-xl bg-green-500 px-7 py-4 font-bold text-black transition hover:bg-green-400"
              >
                اكتشف الملاعب
              </Link>

              <Link
                href="#how-it-works"
                className="rounded-xl border border-white/10 px-7 py-4 font-semibold text-white transition hover:bg-white/5"
              >
                كيف تحجز؟
              </Link>
            </div>
          </div>

          <div className="relative hidden md:block">
            <div className="aspect-square rounded-full bg-green-500/10 blur-3xl" />

            <div className="absolute inset-0 flex items-center justify-center">
              <div className="flex h-80 w-80 items-center justify-center rounded-full border border-green-500/20 bg-green-500/5 text-9xl">
                ⚽
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Search */}
      <section className="mx-auto max-w-5xl px-6">
        <form
          action="/"
          method="GET"
          className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#111b15] p-4 shadow-2xl md:flex-row"
        >
          <input
            type="text"
            name="search"
            defaultValue={search}
            placeholder="ابحث باسم الملعب أو المنشأة أو المدينة..."
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#080f0c] px-5 py-4 text-sm outline-none placeholder:text-zinc-600 focus:border-green-500"
          />

          <button
            type="submit"
            className="rounded-xl bg-green-500 px-8 py-4 font-bold text-black transition hover:bg-green-400"
          >
            ابحث عن ملعب
          </button>
        </form>
      </section>

      {/* Fields */}
      <section id="fields" className="mx-auto max-w-7xl px-6 py-24">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-sm font-semibold text-green-400">
              اختار ملعبك
            </span>
            <h2 className="mt-2 text-3xl font-black">
              الملاعب المتاحة
            </h2>
            <p className="mt-3 text-zinc-400">
              اختار الملعب المناسب وابدأ خطط لماتشك الجاي.
            </p>
          </div>

          <span className="text-sm text-zinc-500">
            {fields.length} ملعب معروض
          </span>
        </div>

        {fields.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map((field) => (
              <article
                key={field.id}
                className="group overflow-hidden rounded-2xl border border-white/10 bg-[#111b15] transition hover:-translate-y-1 hover:border-green-500/40"
              >
                {/* Field Visual */}
                <div className="relative flex h-48 items-center justify-center overflow-hidden bg-linear-to-br from-green-900 to-green-700">
                  <div className="absolute inset-5 rounded-xl border border-white/30" />
                  <div className="absolute inset-y-5 left-1/2 border-l border-white/30" />
                  <div className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/30" />
                  <span className="relative text-5xl">⚽</span>
                  <span className="absolute bottom-4 right-4 rounded-lg bg-black/30 px-3 py-1 text-xs text-white">
                    {field.type || "ملعب كرة قدم"}
                  </span>
                </div>

                <div className="p-5">
                  <h3 className="text-xl font-bold transition group-hover:text-green-400">
                    {field.name}
                  </h3>

                  <p className="mt-2 text-sm text-zinc-400">
                    {field.tenant.name}
                  </p>

                  <div className="mt-4 flex items-center justify-between text-sm text-zinc-500">
                    <span>📍 {field.tenant.city || "الموقع غير محدد"}</span>
                    <span>{field.minDurationMinutes} دقيقة</span>
                  </div>

                  <Link
                    href={`/fields/${field.id}`}
                    className="mt-6 block rounded-xl bg-green-500/10 py-3 text-center text-sm font-bold text-green-400 transition hover:bg-green-500 hover:text-black"
                  >
                    عرض التفاصيل والحجز
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-[#111b15] px-6 py-16 text-center">
            <div className="text-5xl">⚽</div>
            <h3 className="mt-5 text-xl font-bold">
              مفيش ملاعب متاحة حالياً
            </h3>
            <p className="mt-2 text-sm text-zinc-500">
              {search
                ? "جرب البحث باسم مختلف."
                : "لسه مفيش ملاعب منشورة على المنصة."}
            </p>
          </div>
        )}
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className="border-y border-white/10 bg-[#0d1711] py-20"
      >
        <div className="mx-auto max-w-7xl px-6">
          <div className="mb-12 text-center">
            <span className="text-sm font-semibold text-green-400">
              خطوات بسيطة
            </span>
            <h2 className="mt-3 text-3xl font-black">
              احجز ملعبك في 3 خطوات
            </h2>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            {[
              {
                number: "01",
                title: "اختار الملعب",
                description: "تصفح الملاعب واختار المكان المناسب ليك.",
              },
              {
                number: "02",
                title: "حدد موعدك",
                description: "شوف المواعيد المتاحة واختار الوقت المناسب.",
              },
              {
                number: "03",
                title: "أكد الحجز",
                description: "أكد حجزك واستعد للماتش.",
              },
            ].map((step) => (
              <div
                key={step.number}
                className="rounded-2xl border border-white/10 bg-[#111b15] p-8"
              >
                <span className="text-4xl font-black text-green-500/40">
                  {step.number}
                </span>
                <h3 className="mt-5 text-xl font-bold">{step.title}</h3>
                <p className="mt-3 leading-7 text-zinc-400">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 py-8 text-center text-sm text-zinc-500">
        © {new Date().getFullYear()} ملعبك. جميع الحقوق محفوظة.
      </footer>
    </main>
  );
}
