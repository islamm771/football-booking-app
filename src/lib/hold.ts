/**
 * مهلة مراجعة صاحب الملعب لحجز أونلاين لسه مستني تأكيد التحويل.
 *
 * القاعدة (متفق عليها): مهلة المراجعة = ثلث الوقت المتبقي على الميعاد،
 * بحد أدنى 30 دقيقة وحد أقصى 12 ساعة، وعمرها ما تعدّي بداية الميعاد.
 * والحجز أونلاين مش بيتقبل قبل الميعاد بأقل من ساعة.
 *
 * ملف pure (من غير imports) علشان يشتغل في الـ client والـ server.
 */
export const MIN_LEAD_MINUTES = 60;
export const MIN_HOLD_MINUTES = 30;
export const MAX_HOLD_MINUTES = 12 * 60;

const MIN_MS = 60_000;

/** مدة المهلة بالمللي ثانية حسب الوقت المتبقي على الميعاد. */
export function holdDurationMs(msUntilStart: number): number {
  return Math.min(
    MAX_HOLD_MINUTES * MIN_MS,
    Math.max(MIN_HOLD_MINUTES * MIN_MS, msUntilStart / 3),
  );
}

/** وقت انتهاء المهلة (مش بيعدّي بداية الميعاد أبدًا). */
export function holdExpiresAt(now: Date, startsAt: Date): Date {
  const until = now.getTime() + holdDurationMs(startsAt.getTime() - now.getTime());
  return new Date(Math.min(until, startsAt.getTime()));
}

/** أقرب من ساعة على بداية الميعاد → مش متاح أونلاين. */
export function isTooLate(now: Date, startsAt: Date): boolean {
  return startsAt.getTime() - now.getTime() < MIN_LEAD_MINUTES * MIN_MS;
}

/** "30 دقيقة" / "ساعة" / "4 ساعات" / "ساعة و30 دقيقة" */
export function formatHoldAr(ms: number): string {
  const minutes = Math.round(ms / MIN_MS);
  if (minutes < 60) return `${minutes} دقيقة`;

  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = h === 1 ? "ساعة" : h === 2 ? "ساعتين" : h <= 10 ? `${h} ساعات` : `${h} ساعة`;
  return m === 0 ? hours : `${hours} و${m} دقيقة`;
}
