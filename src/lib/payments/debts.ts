import { prisma } from "@/lib/prisma";

/**
 * «مستحقات على عملاء»: حجوزات لسه عليها متبقي ما اتحصّلش، بعد ما ميعادها بدأ/عدّى:
 *  - «لم يحضر»: المتبقي مستحق على العميل.
 *  - «مؤكد» وخلص ميعاده ومحدش حصّل ولا سجّل «لم يحضر»: محتاج حسم من المالك.
 *  - «مكتمل» وعليه متبقي (حجوزات قديمة).
 */
export function debtsWhere(tenantId: string, now: Date) {
  return {
    tenantId,
    source: { not: "BLOCK" as const },
    paymentStatus: { in: ["UNPAID", "PARTIAL"] as ("UNPAID" | "PARTIAL")[] },
    OR: [
      { status: { in: ["NO_SHOW", "COMPLETED"] as ("NO_SHOW" | "COMPLETED")[] } },
      { status: "CONFIRMED" as const, endsAt: { lt: now } },
    ],
  };
}

export function listDebts(tenantId: string, now: Date = new Date()) {
  return prisma.booking.findMany({
    where: debtsWhere(tenantId, now),
    include: {
      field: { select: { name: true } },
      customer: { select: { name: true, phone: true } },
    },
    orderBy: { startsAt: "desc" },
    take: 100,
  });
}

export function countDebts(tenantId: string, now: Date = new Date()) {
  return prisma.booking.count({ where: debtsWhere(tenantId, now) });
}
