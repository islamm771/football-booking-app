// Time helpers. Weekly rules store time as MINUTES FROM MIDNIGHT (tenant timezone).
// 20:00 = 1200. A closing time past midnight is stored as > 1440 (02:00 next day = 1560).

/** Display order for Egypt: week starts on Saturday. value = JS day (0 = Sunday). */
export const DAYS = [
  { value: 6, label: "السبت" },
  { value: 0, label: "الأحد" },
  { value: 1, label: "الاثنين" },
  { value: 2, label: "الثلاثاء" },
  { value: 3, label: "الأربعاء" },
  { value: 4, label: "الخميس" },
  { value: 5, label: "الجمعة" },
] as const;

export const DAY_LABEL: Record<number, string> = Object.fromEntries(
  DAYS.map((d) => [d.value, d.label])
);

const pad = (n: number) => String(n).padStart(2, "0");

/** "20:30" → 1230. Returns null if invalid. */
export function parseHHmm(v: string): number | null {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(v.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** 1230 → "20:30"; wraps past midnight (1560 → "02:00"). Value for <input type="time">. */
export function toHHmm(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/** 1230 → "8:30 م" */
export function formatTime12(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(m % 60)} ${h >= 12 ? "م" : "ص"}`;
}

/**
 * If the end is not after the start, the range crosses midnight → end + 24h.
 * (16:00 → 00:00 becomes 960 → 1440; 16:00 → 02:00 becomes 960 → 1560)
 * Callers must reject from === to before calling.
 */
export function normalizeRange(from: number, to: number): { from: number; to: number } {
  return { from, to: to <= from ? to + 1440 : to };
}

export function formatRange(from: number, to: number): string {
  const label = `${formatTime12(from)} – ${formatTime12(to)}`;
  return to > 1440 ? `${label} (اليوم التالي)` : label;
}
