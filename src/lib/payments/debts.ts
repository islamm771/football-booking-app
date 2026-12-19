
import { prisma } from "@/lib/prisma";

export function receivablesWhere(tenantId: string) {
  return {
    tenantId,
    source: { not: "BLOCK" as const },
    paymentStatus: { in: ["UNPAID", "PARTIAL"] as ("UNPAID" | "PARTIAL")[] },
    status: {
      in: ["CONFIRMED", "NO_SHOW", "COMPLETED"] as (
        | "CONFIRMED"
        | "NO_SHOW"
        | "COMPLETED"
      )[],
    },
  };
}

export function listReceivables(tenantId: string) {
  return prisma.booking.findMany({
    where: receivablesWhere(tenantId),
    include: {
      field: { select: { name: true } },
      customer: { select: { id: true, name: true, phone: true } },
    },
    orderBy: { startsAt: "asc" },
  });
}

/**
 * المستحقات التي بدأ موعدها أو انتهى بالفعل.
 */
export function debtsWhere(tenantId: string, now: Date) {
  return {
    ...receivablesWhere(tenantId),
    OR: [
      { status: { in: ["NO_SHOW", "COMPLETED"] as ("NO_SHOW" | "COMPLETED")[] } },
      { status: "CONFIRMED" as const, startsAt: { lte: now } },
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
