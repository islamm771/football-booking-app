import type { Prisma } from "@/generated/prisma/client";
import { DISMISSED_TRANSFER_NOTE } from "@/lib/payments/service";
import { prisma } from "@/lib/prisma";

/**
 * «فلوس لازم تتردّ»: حجوزات ملغية لسه موضوع فلوس العميل فيها ما اتحسمش.
 *  - فيه مبلغ مسجّل عند المنشأة (paidAmount > 0)، أو
 *  - فيه تحويل (محفظة) اتقفل أو لسه مستني من غير ما يتأكد (العميل ممكن يكون حوّل فعلًا).
 */
export function owedRefundsWhere(tenantId: string): Prisma.BookingWhereInput {
  return {
    tenantId,
    status: "CANCELLED",
    refundResolvedAt: null,
    OR: [
      { paidAmount: { gt: 0 } },
      {
        payments: {
          some: {
            kind: "PAYMENT",
            method: { not: "CASH" },
            status: { in: ["PENDING", "FAILED"] },
          },
        },
      },
    ],
  };
}

export function countOwedRefunds(tenantId: string) {
  return prisma.booking.count({ where: owedRefundsWhere(tenantId) });
}

export function listOwedRefunds(tenantId: string) {
  return prisma.booking.findMany({
    where: owedRefundsWhere(tenantId),
    include: {
      field: { select: { name: true } },
      customer: { select: { name: true, phone: true } },
      payments: {
        select: {
          id: true,
          kind: true,
          status: true,
          method: true,
          amount: true,
          senderPhone: true,
          senderRef: true,
          gatewayRef: true,
          paidAt: true,
          note: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { cancelledAt: "desc" },
  });
}

export type OwedItem = Awaited<ReturnType<typeof listOwedRefunds>>[number] & {
  /** ينفع يتثبّت: حجز أونلاين، ميعاده لسه جاي، فيه تحويل اتقفل بسبب الإلغاء، والميعاد لسه فاضي */
  canRevive: boolean;
  /** نفس الشروط بس الميعاد اتحجز لحد تاني */
  slotTaken: boolean;
};

/** نفس القايمة + هل كل حجز ينفع يتثبّت (الميعاد لسه فاضي ولا لأ) */
export async function listOwedRefundsWithRevive(tenantId: string, now: Date = new Date()): Promise<OwedItem[]> {
  const owed = await listOwedRefunds(tenantId);

  return Promise.all(
    owed.map(async (b) => {
      const eligible =
        b.source === "ONLINE" &&
        b.startsAt > now &&
        b.payments.some(
          (p) =>
            p.kind === "PAYMENT" &&
            p.status === "FAILED" &&
            p.method !== "CASH" &&
            p.note === DISMISSED_TRANSFER_NOTE,
        );
      if (!eligible) return { ...b, canRevive: false, slotTaken: false };

      const clash = await prisma.booking.findFirst({
        where: {
          fieldId: b.fieldId,
          id: { not: b.id },
          status: { not: "CANCELLED" },
          startsAt: { lt: b.endsAt },
          endsAt: { gt: b.startsAt },
        },
        select: { id: true },
      });
      return { ...b, canRevive: !clash, slotTaken: !!clash };
    }),
  );
}
