export const DEPOSIT_PERCENT = 25;

export type PriceRule = {
  fieldId: string | null;
  dayOfWeek: number | null;
  fromMin: number;
  toMin: number;
  pricePerHour: number;
  priority: number;
};

const SEG = 15;

/** السعر الإجمالي بتقسيم الحجز لقطع 15 دقيقة، كل قطعة بتاخد سعر القاعدة الأعلى أولوية. */
export function calcPrice(
  rules: PriceRule[],
  fieldId: string,
  dayOfWeek: number,
  startMin: number,
  durationMin: number,
  fallbackPerHour: number | null,
): number | null {
  let total = 0;

  for (let m = startMin; m < startMin + durationMin; m += SEG) {
    const rule = rules
      .filter(
        (r) =>
          (r.fieldId === null || r.fieldId === fieldId) &&
          (r.dayOfWeek === null || r.dayOfWeek === dayOfWeek) &&
          m >= r.fromMin &&
          m < r.toMin,
      )
      .sort(
        (a, b) =>
          b.priority - a.priority ||
          Number(b.fieldId !== null) - Number(a.fieldId !== null),
      )[0];

    const perHour = rule?.pricePerHour ?? fallbackPerHour;
    if (perHour == null) return null;
    total += (perHour * SEG) / 60;
  }

  return Math.round(total * 100) / 100;
}

export const depositOf = (total: number) =>
  Math.ceil((total * DEPOSIT_PERCENT) / 100);