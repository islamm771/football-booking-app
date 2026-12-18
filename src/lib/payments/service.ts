import { Prisma } from "@/generated/prisma/client";
import { writeAudit } from "@/lib/audit";
import type { RefundMethod } from "@/lib/payments/methods";

/**
 * كل تغيير في فلوس الحجز بيعدّي من هنا، جوه prisma.$transaction،
 * وكل عملية بتكتب سطر في AuditLog في نفس الـ transaction (يا الاتنين يتسجلوا يا ولا واحد).
 *
 * الأخطاء بترجع كأكواد في message:
 *   NOT_FOUND | CANCELLED | TOO_MUCH | NOT_CANCELLABLE | NOTHING_TO_REFUND
 */
type Tx = Prisma.TransactionClient;

const dec = (v: Prisma.Decimal | number | string) => new Prisma.Decimal(v);

/**
 * ترتيب القفل ثابت في كل العمليات: صف الحجز الأول، وبعدين صفوف الدفعات.
 * لو عملية قفلت بالعكس مع عملية تانية على نفس الحجز بيحصل deadlock.
 */
async function lockBooking(tx: Tx, tenantId: string, bookingId: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "Booking"
    WHERE "id" = ${bookingId} AND "tenantId" = ${tenantId}
    FOR UPDATE
  `;
  if (rows.length === 0) throw new Error("NOT_FOUND");
}

// ───────────────────────── تحصيل ─────────────────────────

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
    select: { id: true, bookingId: true, amount: true, method: true },
  });
  if (!pay) throw new Error("NOT_FOUND");

  await lockBooking(tx, tenantId, pay.bookingId);

  // اللي بيكسب هو اللي يقلب الحالة؛ التاني count = 0
  const flipped = await tx.payment.updateMany({
    where: { id: pay.id, tenantId, status: "PENDING" },
    data: { status: "SUCCEEDED", receivedById: userId, paidAt: new Date() },
  });
  if (flipped.count !== 1) throw new Error("NOT_FOUND"); // اتراجع قبل كده

  // لو رمى CANCELLED / TOO_MUCH الـ transaction كلها بترجع والتحويل يفضل PENDING
  const res = await creditBooking(tx, { tenantId, bookingId: pay.bookingId, amount: pay.amount });

  await writeAudit(tx, {
    tenantId,
    userId,
    entity: "Booking",
    entityId: pay.bookingId,
    action: "transfer_confirmed",
    after: {
      paymentId: pay.id,
      amount: pay.amount.toFixed(2),
      method: pay.method,
      bookingConfirmed: res.becameConfirmed,
    },
  });

  return res;
}

/** رفض تحويل: PENDING → FAILED مرة واحدة، ويلغي الحجز لو لسه PENDING. */
export async function rejectTransfer(
  tx: Tx,
  args: { tenantId: string; paymentId: string; userId: string | null },
) {
  const { tenantId, paymentId, userId } = args;

  const pay = await tx.payment.findFirst({
    where: { id: paymentId, tenantId, kind: "PAYMENT" },
    select: { id: true, bookingId: true, amount: true },
  });
  if (!pay) throw new Error("NOT_FOUND");

  await lockBooking(tx, tenantId, pay.bookingId);

  const flipped = await tx.payment.updateMany({
    where: { id: pay.id, tenantId, status: "PENDING" },
    data: { status: "FAILED", receivedById: userId },
  });
  if (flipped.count !== 1) throw new Error("NOT_FOUND");

  const cancelled = await tx.booking.updateMany({
    where: { id: pay.bookingId, tenantId, status: "PENDING" },
    data: {
      status: "CANCELLED",
      cancelledAt: new Date(),
      cancelledById: userId,
      cancelReason: "تم رفض التحويل",
      holdExpiresAt: null,
    },
  });

  await writeAudit(tx, {
    tenantId,
    userId,
    entity: "Booking",
    entityId: pay.bookingId,
    action: "transfer_rejected",
    after: {
      paymentId: pay.id,
      amount: pay.amount.toFixed(2),
      bookingCancelled: cancelled.count === 1,
    },
  });
}

/**
 * تحصيل الكاش بيُعتبر «العميل جه» لو حصل قبل بداية الحجز بساعة (وقت وصول العميل) أو بعده.
 * قبل كده (مثلًا عميل دفع كاش قبلها بأسبوع) الحجز بيفضل مؤكد.
 */
export const ARRIVAL_WINDOW_MS = 60 * 60 * 1000;

/**
 * تحصيل كاش في الملعب.
 * لو التحصيل سوّى حساب الحجز كله (والحجز مؤكد وفي وقت الحضور) → الحجز بيتحوّل «مكتمل» لوحده:
 * صاحب الملعب بيحصّل المتبقي يبقى العميل جه. حجز «لم يحضر» بيفضل «لم يحضر» حتى لو العميل سدّد بعدين.
 */
export async function addCash(
  tx: Tx,
  args: {
    tenantId: string;
    bookingId: string;
    amount: Prisma.Decimal;
    userId: string | null;
    now?: Date;
  },
) {
  const { tenantId, bookingId, amount, userId } = args;
  const now = args.now ?? new Date();

  const res = await creditBooking(tx, { tenantId, bookingId, amount });

  const payment = await tx.payment.create({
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

  const b = await tx.booking.findUniqueOrThrow({
    where: { id: bookingId },
    select: { status: true, paidAmount: true, totalPrice: true, startsAt: true },
  });
  const completed =
    b.status === "CONFIRMED" &&
    b.paidAmount.gte(b.totalPrice) &&
    now.getTime() >= b.startsAt.getTime() - ARRIVAL_WINDOW_MS;

  if (completed) {
    await tx.booking.update({ where: { id: bookingId }, data: { status: "COMPLETED" } });
  }

  await writeAudit(tx, {
    tenantId,
    userId,
    entity: "Booking",
    entityId: bookingId,
    action: "cash_collected",
    after: {
      paymentId: payment.id,
      amount: amount.toFixed(2),
      bookingConfirmed: res.becameConfirmed,
      bookingCompleted: completed,
    },
  });

  return { ...res, completed };
}

// ───────────────────────── استرداد ─────────────────────────

/**
 * يسجّل استرداد ويخصمه من paidAmount بشكل ذرّي: الـ UPDATE بيرفض لو المبلغ أكبر
 * من المدفوع، فمهما حصل استردادين متزامنين المدفوع عمره ما ينزل عن صفر
 * ومفيش مبلغ يتردّ مرتين.
 */
export async function refundBooking(
  tx: Tx,
  args: {
    tenantId: string;
    bookingId: string;
    userId: string | null;
    amount: Prisma.Decimal;
    method: RefundMethod;
    note?: string | null;
  },
) {
  const { tenantId, bookingId, userId, amount, method } = args;
  const amountStr = amount.toFixed(2);

  const updated = await tx.$executeRaw`
    UPDATE "Booking"
    SET "paidAmount" = "paidAmount" - ${amountStr}::numeric,
        "updatedAt"  = NOW()
    WHERE "id" = ${bookingId}
      AND "tenantId" = ${tenantId}
      AND "paidAmount" >= ${amountStr}::numeric
  `;

  if (updated === 0) {
    const exists = await tx.booking.findFirst({ where: { id: bookingId, tenantId }, select: { id: true } });
    throw new Error(exists ? "TOO_MUCH" : "NOT_FOUND");
  }

  const b = await tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
  const paymentStatus = b.paidAmount.lte(0) ? "REFUNDED" : b.paidAmount.gte(b.totalPrice) ? "PAID" : "PARTIAL";

  // حجز ملغي ومفيش فلوس مسجّلة فاضلة ومفيش تحويلات لسه ما اتحسمتش → الحالة اتقفلت
  let resolved = false;
  if (b.status === "CANCELLED" && b.paidAmount.lte(0) && !b.refundResolvedAt) {
    const open = await tx.payment.count({
      where: {
        tenantId,
        bookingId,
        kind: "PAYMENT",
        method: { not: "CASH" },
        status: { in: ["PENDING", "FAILED"] },
      },
    });
    resolved = open === 0;
  }

  await tx.booking.update({
    where: { id: bookingId },
    data: { paymentStatus, ...(resolved ? { refundResolvedAt: new Date() } : {}) },
  });

  const refund = await tx.payment.create({
    data: {
      tenantId,
      bookingId,
      kind: "REFUND",
      method,
      status: "SUCCEEDED",
      amount,
      receivedById: userId, // اللي سجّل الاسترداد
      note: args.note ?? null,
    },
  });

  await writeAudit(tx, {
    tenantId,
    userId,
    entity: "Booking",
    entityId: bookingId,
    action: "refund",
    after: {
      paymentId: refund.id,
      amount: amountStr,
      method,
      note: args.note ?? null,
      paidAfter: b.paidAmount.toFixed(2),
      caseResolved: resolved,
    },
  });

  return { refundId: refund.id, paidAfter: b.paidAmount, paymentStatus };
}

// ───────────────────────── إلغاء ─────────────────────────

export type CancelRefund =
  | { mode: "full"; method: RefundMethod }
  | { mode: "partial"; amount: Prisma.Decimal; method: RefundMethod };

/**
 * يلغي الحجز (PENDING / CONFIRMED فقط) مع سبب إلزامي، ويقفل أي تحويل لسه ما اتراجعش،
 * وبشكل اختياري يرجّع فلوس العميل في نفس الـ transaction.
 * لو الاسترداد فشل (مبلغ أكبر من المدفوع مثلًا) الإلغاء كله بيرجع.
 */
export async function cancelWithRefund(
  tx: Tx,
  args: {
    tenantId: string;
    bookingId: string;
    userId: string | null;
    reason: string;
    refund?: CancelRefund;
    /**
     * true لما صاحب المنشأة هو اللي لغى واختار صراحةً (رجّع / رجّع جزء / احتفظ بالمقدم):
     * وقتها موضوع فلوس العميل بيتقفل. لو موظف لغى، بيفضل لحد ما المالك يحسمه.
     */
    ownerDecision?: boolean;
  },
) {
  const { tenantId, bookingId, userId, reason, refund, ownerDecision } = args;

  const before = await tx.booking.findFirst({
    where: { id: bookingId, tenantId },
    select: { status: true },
  });
  if (!before) throw new Error("NOT_FOUND");

  // أول UPDATE بياخد lock على صف الحجز: أي تأكيد تحويل/كاش متزامن هيستنى وبعدين يفشل (CANCELLED)
  const cancelled = await tx.booking.updateMany({
    where: { id: bookingId, tenantId, status: { in: ["PENDING", "CONFIRMED"] } },
    data: {
      status: "CANCELLED",
      cancelledAt: new Date(),
      cancelledById: userId,
      cancelReason: reason,
      holdExpiresAt: null,
    },
  });
  if (cancelled.count !== 1) throw new Error("NOT_CANCELLABLE");

  // تحويلات لسه مستنية مراجعة → بتتقفل (الاسم/الرقم/المبلغ فاضلين في السجل عشان الرد اليدوي)
  const dismissed = await tx.payment.updateMany({
    where: { tenantId, bookingId, kind: "PAYMENT", status: "PENDING" },
    data: { status: "FAILED", note: DISMISSED_TRANSFER_NOTE },
  });

  let refunded: string | null = null;
  if (refund) {
    let amount: Prisma.Decimal;
    if (refund.mode === "full") {
      // المبلغ بيتقرا هنا بعد الـ lock، فمفيش فرق بين اللي شافه المستخدم واللي اتدفع فعلًا
      const fresh = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        select: { paidAmount: true },
      });
      amount = fresh.paidAmount;
    } else {
      amount = refund.amount;
    }
    if (amount.lte(0)) throw new Error("NOTHING_TO_REFUND");

    await refundBooking(tx, {
      tenantId,
      bookingId,
      userId,
      amount: dec(amount),
      method: refund.method,
      note: "استرداد عند إلغاء الحجز",
    });
    refunded = amount.toFixed(2);
  }

  // تحويل لسه ما اتراجعش واتقفل دلوقتي = فلوس ممكن تكون عند العميل ولازم المالك يحسمها يدويًا
  const paidNow = (
    await tx.booking.findUniqueOrThrow({ where: { id: bookingId }, select: { paidAmount: true } })
  ).paidAmount;
  const resolved = dismissed.count === 0 && (paidNow.lte(0) || ownerDecision === true);
  if (resolved) {
    await tx.booking.update({ where: { id: bookingId }, data: { refundResolvedAt: new Date() } });
  }

  await writeAudit(tx, {
    tenantId,
    userId,
    entity: "Booking",
    entityId: bookingId,
    action: "cancel",
    before: { status: before.status },
    after: { reason, dismissedTransfers: dismissed.count, refunded, caseResolved: resolved },
  });

  return { refunded, dismissedTransfers: dismissed.count, caseResolved: resolved };
}

/**
 * قفل موضوع فلوس العميل لحجز ملغي من غير تسجيل استرداد:
 * (التحويل ما وصلش / رجّعتها بره السيستم / قررت أحتفظ بالمقدم...). المالك بس.
 */
export async function closeRefundCase(
  tx: Tx,
  args: { tenantId: string; bookingId: string; userId: string | null; note?: string | null },
) {
  const { tenantId, bookingId, userId } = args;

  await lockBooking(tx, tenantId, bookingId);

  const b = await tx.booking.findFirst({
    where: { id: bookingId, tenantId, status: "CANCELLED", refundResolvedAt: null },
    select: { paidAmount: true },
  });
  if (!b) throw new Error("NOT_FOUND");

  await tx.booking.update({ where: { id: bookingId }, data: { refundResolvedAt: new Date() } });

  await writeAudit(tx, {
    tenantId,
    userId,
    entity: "Booking",
    entityId: bookingId,
    action: "refund_case_closed",
    after: { note: args.note ?? null, paidLeft: b.paidAmount.toFixed(2) },
  });
}

// ───────────────────────── انتهاء مهلة المراجعة ─────────────────────────

/**
 * يلغي حجز أونلاين مهلة مراجعته خلصت (بيتنادى من الـ cron).
 * - بيقفل صف الحجز الأول (نفس ترتيب القفل بتاع التأكيد والإلغاء → مفيش deadlock).
 * - لو صاحب الملعب لحق وأكّد/لغى قبلنا، مفيش حاجة بتتعمل (بيرجع null).
 * - التحويلات اللي لسه ما اتراجعتش بتتقفل (الحجز بيدخل «فلوس لازم تتردّ» عند المالك،
 *   والعميل يشوف في صفحة الحالة إن تحويله ماتأكدش).
 */
export async function expireHold(
  tx: Tx,
  args: { tenantId: string; bookingId: string; now: Date },
) {
  const { tenantId, bookingId, now } = args;

  await lockBooking(tx, tenantId, bookingId);

  const cancelled = await tx.booking.updateMany({
    where: { id: bookingId, tenantId, status: "PENDING", holdExpiresAt: { lt: now } },
    data: {
      status: "CANCELLED",
      cancelledAt: now,
      cancelledById: null,
      cancelReason: "انتهت مهلة مراجعة التحويل",
      holdExpiresAt: null,
    },
  });
  if (cancelled.count !== 1) return null;

  const dismissed = await tx.payment.updateMany({
    where: { tenantId, bookingId, kind: "PAYMENT", status: "PENDING" },
    data: { status: "FAILED", note: DISMISSED_TRANSFER_NOTE },
  });

  await writeAudit(tx, {
    tenantId,
    userId: null,
    entity: "Booking",
    entityId: bookingId,
    action: "hold_expired",
    after: { dismissedTransfers: dismissed.count },
  });

  return { dismissedTransfers: dismissed.count };
}

// ───────────────────────── تثبيت حجز اتلغى بانتهاء المهلة ─────────────────────────

/** نفس الملاحظة اللي بتتكتب لما تحويل بيتقفل بسبب إلغاء الحجز قبل ما يتراجع */
export const DISMISSED_TRANSFER_NOTE = "الحجز اتلغى قبل مراجعة التحويل";

function isOverlapViolation(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const err = e as { meta?: unknown; message?: unknown };
  let blob = "";
  try {
    blob = JSON.stringify(err.meta ?? {});
  } catch {
    /* ignore */
  }
  const message = typeof err.message === "string" ? err.message : "";
  return blob.includes("23P01") || blob.includes("booking_no_overlap") || message.includes("booking_no_overlap");
}

/**
 * يرجّع حجز أونلاين اتلغى (انتهت المهلة أو اتلغى قبل مراجعة التحويل) لحالة «مؤكد»،
 * ويحسب التحويل المقفول كمدفوع. بيشتغل بس لو الميعاد لسه فاضي:
 * الـ UPDATE نفسه بتفحصه قاعدة البيانات (قيد منع التعارض)، فلو حد تاني حجز الميعاد
 * في نفس اللحظة واحد بس هو اللي يكسب ومفيش حجز مزدوج أبدًا.
 *
 * أكواد الأخطاء: NOT_FOUND | PAST | NO_TRANSFER | TOO_MUCH | SLOT_TAKEN
 */
export async function reviveBooking(
  tx: Tx,
  args: { tenantId: string; bookingId: string; userId: string | null; now?: Date },
) {
  const { tenantId, bookingId, userId } = args;
  const now = args.now ?? new Date();

  await lockBooking(tx, tenantId, bookingId);

  const b = await tx.booking.findFirst({
    where: { id: bookingId, tenantId, status: "CANCELLED", source: "ONLINE", refundResolvedAt: null },
    select: { startsAt: true, totalPrice: true, paidAmount: true },
  });
  if (!b) throw new Error("NOT_FOUND");
  if (b.startsAt <= now) throw new Error("PAST");

  const dismissed = await tx.payment.findMany({
    where: {
      tenantId,
      bookingId,
      kind: "PAYMENT",
      status: "FAILED",
      method: { not: "CASH" },
      note: DISMISSED_TRANSFER_NOTE, // تحويل اتقفل بسبب الإلغاء، مش تحويل المالك رفضه
    },
    select: { id: true, amount: true },
  });
  if (dismissed.length === 0) throw new Error("NO_TRANSFER");

  const add = dismissed.reduce((sum, p) => sum.plus(p.amount), new Prisma.Decimal(0));
  const newPaid = b.paidAmount.plus(add);
  if (newPaid.gt(b.totalPrice)) throw new Error("TOO_MUCH");

  try {
    await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: "CONFIRMED",
        cancelReason: null,
        cancelledAt: null,
        cancelledById: null,
        holdExpiresAt: null,
        paidAmount: newPaid,
        paymentStatus: newPaid.gte(b.totalPrice) ? "PAID" : "PARTIAL",
      },
    });
  } catch (e) {
    if (isOverlapViolation(e)) throw new Error("SLOT_TAKEN");
    throw e;
  }

  await tx.payment.updateMany({
    where: { id: { in: dismissed.map((p) => p.id) }, tenantId, status: "FAILED" },
    data: {
      status: "SUCCEEDED",
      receivedById: userId,
      paidAt: now,
      note: "اتأكد بعد انتهاء المهلة (تثبيت الحجز)",
    },
  });

  await writeAudit(tx, {
    tenantId,
    userId,
    entity: "Booking",
    entityId: bookingId,
    action: "booking_revived",
    after: { paymentIds: dismissed.map((p) => p.id), amount: add.toFixed(2), paidAfter: newPaid.toFixed(2) },
  });

  return { bookingId, amount: add };
}
