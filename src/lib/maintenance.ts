import { expireHold } from "@/lib/payments/service";
import { prisma } from "@/lib/prisma";

/** الحجز المؤكد بيتحوّل «مكتمل» بعد نهايته بالمدة دي (علشان المالك يلحق يسجّل «لم يحضر») */
export const AUTO_COMPLETE_GRACE_MS = 12 * 60 * 60 * 1000;

const BATCH = 200;

/**
 * شغل الصيانة الدوري (بيتنادى من /api/cron/maintenance كل كام دقيقة):
 *  1) يلغي حجوزات أونلاين مهلة مراجعتها خلصت.
 *  2) يحوّل الحجز المؤكد المنتهي والمدفوع بالكامل لـ «مكتمل».
 * آمن لو اتنفّذ مرتين أو بالتوازي مع تأكيد/إلغاء المالك.
 */
export async function runMaintenance(now: Date = new Date()) {
  // ───── 1) مهل انتهت ─────
  const due = await prisma.booking.findMany({
    where: { status: "PENDING", holdExpiresAt: { lt: now } },
    select: { id: true, tenantId: true },
    orderBy: { holdExpiresAt: "asc" },
    take: BATCH,
  });

  const expiredIds: string[] = [];
  for (const b of due) {
    try {
      const res = await prisma.$transaction((tx) =>
        expireHold(tx, { tenantId: b.tenantId, bookingId: b.id, now }),
      );
      if (res) expiredIds.push(b.id);
    } catch (e) {
      // حجز واحد بايظ ما يوقفش الباقي
      console.error("expireHold failed for", b.id, e);
    }
  }

  // ───── 2) حجوزات خلصت ─────
  // بس المدفوعة بالكامل. حجز عليه متبقي ما اتحصّلش بيفضل «مؤكد» لحد ما المالك يحسمه
  // (يحصّل = اكتمل، أو «لم يحضر» والمتبقي يفضل مستحق).
  const completed = await prisma.booking.updateMany({
    where: {
      status: "CONFIRMED",
      paymentStatus: "PAID",
      endsAt: { lt: new Date(now.getTime() - AUTO_COMPLETE_GRACE_MS) },
    },
    data: { status: "COMPLETED" },
  });

  return {
    expiredIds,
    completed: completed.count,
    /** لو true: فيه حجوزات تانية منتهية، الجولة الجاية هتكملها */
    hasMore: due.length === BATCH,
  };
}
