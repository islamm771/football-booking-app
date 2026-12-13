// السيرفر بيفتح الرابط اللي صاحب الملعب كتبه، فبنسمح بدومينات جوجل بس (حماية من SSRF)
const ALLOWED_HOSTS = new Set([
  "maps.app.goo.gl",
  "goo.gl",
  "google.com",
  "www.google.com",
  "maps.google.com",
  "google.com.eg",
  "www.google.com.eg",
]);

const isAllowed = (u: URL) =>
  u.protocol === "https:" && ALLOWED_HOSTS.has(u.hostname);

const embed = (q: string) =>
  `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=16&output=embed`;

function fromUrl(url: string): string | null {
  const u = new URL(url);

  // رابط "Embed a map" الرسمي من جوجل
  if (u.pathname.startsWith("/maps/embed")) return url;

  const patterns = [
    /@(-?\d+\.\d+),(-?\d+\.\d+)/, // /@30.04,31.23,17z
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, // ...!3d30.04!4d31.23
  ];
  for (const p of patterns) {
    const m = p.exec(url);
    if (m) return embed(`${m[1]},${m[2]}`);
  }

  for (const key of ["q", "query", "ll", "destination"]) {
    const v = u.searchParams.get(key);
    if (v) return embed(v);
  }

  // /maps/place/اسم+المكان/...
  const place = /\/maps\/place\/([^/@]+)/.exec(u.pathname);
  if (place) return embed(decodeURIComponent(place[1]).replace(/\+/g, " "));

  return null;
}

/** بيرجّع رابط iframe صالح من رابط جوجل ماب، أو null لو معرفش */
export async function getMapEmbedUrl(raw: string): Promise<string | null> {
  try {
    let current = raw;

    for (let i = 0; i < 5; i++) {
      const u = new URL(current);
      if (!isAllowed(u)) return null;

      const direct = fromUrl(current);
      if (direct) return direct;

      const res = await fetch(current, {
        redirect: "manual",
        headers: { "User-Agent": "Mozilla/5.0" },
        next: { revalidate: 60 * 60 * 24 }, // كاش يوم
      });

      const loc = res.headers.get("location");
      if (!loc) return null;
      current = new URL(loc, current).toString();
    }
  } catch {
    // أي فشل = نرجع للزرار بس
  }
  return null;
}