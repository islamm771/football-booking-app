import { Prisma } from "@/generated/prisma/client";

/**
 * كل تغيير في فلوس الحجز بيعدّي من هنا، جوه prisma.$transaction.
 * الأخطاء بترجع كأكواد في message: NOT_FOUND | CANCELLED | TOO_MUCH
 */
type Tx = Prisma.TransactionClient;

/**
 * يزوّد paidAmount بشكل ذرّي (atomic): الـ UPDATE نفسه بيرفض لو الحجز ملغي
 * أو المبلغ هيعدّي إجمالي الحجز، فمهما حصل تنفيذين متزامنين مفيش حاجة بتتحسب مرتين.
 * بعدها بيظبط paymentStatus، وبيأكد الحجز لو كان PENDING والمقدم اكتمل.
 */
export async function creditBooking(
  tx: Tx,
  args: { tenantId: string; bookingId: string; amount: Prisma.Decimal },
) {
  const { tenantId, bookingId, amount } = args;
  const amountStr = amount.toFixed(2);

  const updated = await tx.$executeRaw`
    UPDATE "Booking"
    SET "paidAmount" = "paidAmount" + ${amountStr}::numeric,
        "updatedAt"  = NOW()
    WHERE "id" = ${bookingId}
      AND "tenantId" = ${tenantId}
      AND "status" <> 'CANCELLED'
      AND "paidAmount" + ${amountStr}::numeric <= "totalPrice"
  `;

  if (updated === 0) {
    const b = await tx.booking.findFirst({
      where: { id: bookingId, tenantId },
      select: { status: true },
    });
    if (!b) throw new Error("NOT_FOUND");
    if (b.status === "CANCELLED") throw new Error("CANCELLED");
    throw new Error("TOO_MUCH");
  }

  const b = await tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
  const fullyPaid = b.paidAmount.gte(b.totalPrice);
  const depositPaid = b.paidAmount.gte(b.depositAmount);
  const becameConfirmed = b.status === "PENDING" && depositPaid;

  await tx.booking.update({
    where: { id: bookingId },
    data: {
      paymentStatus: fullyPaid ? "PAID" : "PARTIAL",
      ...(becameConfirmed ? { status: "CONFIRMED", holdExpiresAt: null } : {}),
    },
  });

  return { bookingId, becameConfirmed };
}

/** تأكيد تحويل: PENDING → SUCCEEDED مرة واحدة بس (compare-and-set). */
export async function confirmTransfer(
  tx: Tx,
  args: { tenantId: string; paymentId: string; userId: string | null },
) {
  const { tenantId, paymentId, userId } = args;

  const pay = await tx.payment.findFirst({
    where: { id: paymentId, tenantId, kind: "PAYMENT" },
    select: { id: true, bookingId: true, amount: true },
  });
  if (!pay) throw new Error("NOT_FOUND");

  // اللي بيكسب هو اللي يقلب الحالة؛ التاني count = 0
  const flipped = await tx.payment.updateMany({
    where: { id: pay.id, tenantId, status: "PENDING" },
    data: { status: "SUCCEEDED", receivedById: userId, paidAt: new Date() },
  });
  if (flipped.count !== 1) throw new Error("NOT_FOUND"); // اتراجع قبل كده

  // لو رمى CANCELLED / TOO_MUCH الـ transaction كلها بترجع والتحويل يفضل PENDING
  return creditBooking(tx, { tenantId, bookingId: pay.bookingId, amount: pay.amount });
}

/** رفض تحويل: PENDING → FAILED مرة واحدة، ويلغي الحجز لو لسه PENDING. */
export async function rejectTransfer(
  tx: Tx,
  args: { tenantId: string; paymentId: string; userId: string | null },
) {
  const { tenantId, paymentId, userId } = args;

  const pay = await tx.payment.findFirst({
    where: { id: paymentId, tenantId, kind: "PAYMENT" },
    select: { id: true, bookingId: true },
  });
  if (!pay) throw new Error("NOT_FOUND");

  const flipped = await tx.payment.updateMany({
    where: { id: pay.id, tenantId, status: "PENDING" },
    data: { status: "FAILED", receivedById: userId },
  });
  if (flipped.count !== 1) throw new Error("NOT_FOUND");

  await tx.booking.updateMany({
    where: { id: pay.bookingId, tenantId, status: "PENDING" },
    data: {
      status: "CANCELLED",
      cancelledAt: new Date(),
      cancelledById: userId,
      cancelReason: "تم رفض التحويل",
      holdExpiresAt: null,
    },
  });
}

/** تحصيل كاش في الملعب. */
export async function addCash(
  tx: Tx,
  args: { tenantId: string; bookingId: string; amount: Prisma.Decimal; userId: string | null },
) {
  const { tenantId, bookingId, amount, userId } = args;

  const res = await creditBooking(tx, { tenantId, bookingId, amount });

  await tx.payment.create({
    data: {
      tenantId,
      bookingId,
      kind: "PAYMENT",
      method: "CASH",
      status: "SUCCEEDED",
      amount,
      receivedById: userId,
      note: "تحصيل كاش في الملعب",
    },
  });

  return res;
}
