"use server";

import { Prisma } from "@/generated/prisma/client";
import { writeAudit } from "@/lib/audit";
import { authOptions } from "@/lib/auth"; // عدّل المسار لو مختلف
import { isRefundMethod } from "@/lib/payments/methods";
import {
    addCash,
    cancelWithRefund,
    closeRefundCase as closeCaseInTx,
    refundBooking as refundInTx,
    reviveBooking as reviveInTx,
    type CancelRefund,
} from "@/lib/payments/service";
import { calcPrice, depositOf, type PriceRule } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";
import { requireActivePage } from "@/lib/tenant-guards";
import { getZonedDateTimeUtc, isValidDate } from "@/lib/utils";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";

export type BookingsState = { ok?: boolean; error?: string };

async function currentUserId() {
  const session = await getServerSession(authOptions);
  return (session?.user as { id?: string } | undefined)?.id ?? null;
}

function normalizePhone(input: string) {
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  let d = input
    .replace(/[٠-٩]/g, (c) => String(arabic.indexOf(c)))
    .replace(/\D/g, "");
  if (d.startsWith("20") && d.length === 12) d = "0" + d.slice(2);
  return d;
}

function isOverlapError(e: unknown) {
  const x = e as { message?: string; code?: string; meta?: unknown };
  const blob = `${x?.message ?? ""} ${x?.code ?? ""} ${JSON.stringify(x?.meta ?? {})}`;
  return blob.includes("booking_no_overlap") || blob.includes("23P01");
}

function done() {
  revalidatePath("/dashboard/bookings");
  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard");
}

// ───────────── إلغاء حجز (سبب إلزامي + استرداد اختياري) ─────────────
export type CancelInput = {
  reason: string;
  refund: { mode: "none" | "full" | "partial"; amount?: number; method?: string };
};

const MONEY_ERRORS: Record<string, string> = {
  NOT_FOUND: "الحجز غير موجود.",
  NOT_CANCELLABLE: "الحجز ده مش ممكن يتلغي.",
  FULLY_PAID: "مينفعش تلغي الحجز بعد سداد المبلغ بالكامل.",
  TOO_MUCH: "مبلغ الاسترداد أكبر من المدفوع.",
  NOTHING_TO_REFUND: "مفيش مبلغ مدفوع يتردّ.",
};

function moneyError(e: unknown, label: string): BookingsState {
  const code = e instanceof Error ? e.message : "";
  if (MONEY_ERRORS[code]) return { error: MONEY_ERRORS[code] };
  console.error(`${label} error:`, e);
  return { error: "حصل خطأ. حاول تاني." };
}

export async function cancelBooking(
  bookingId: string,
  input: CancelInput,
): Promise<BookingsState> {
  const { tenantId, role } = await requireActivePage();
  const userId = await currentUserId();

  const reason = String(input?.reason ?? "").trim();
  if (reason.length < 3) return { error: "اكتب سبب الإلغاء." };
  if (reason.length > 300) return { error: "سبب الإلغاء طويل (أقصى حد 300 حرف)." };

  const mode = input?.refund?.mode;
  if (mode !== "none" && mode !== "full" && mode !== "partial") {
    return { error: "اختار هتسترد فلوس العميل ولا لأ." };
  }

  let refund: CancelRefund | undefined;
  if (mode !== "none") {
    // الفلوس الخارجة من المنشأة لصاحبها بس
    if (role !== "OWNER") return { error: "تسجيل الاسترداد لصاحب المنشأة بس." };

    const method = input.refund.method;
    if (!isRefundMethod(method)) return { error: "اختار طريقة الاسترداد." };

    if (mode === "full") {
      refund = { mode, method };
    } else {
      const amount = Number(input.refund.amount);
      if (!Number.isFinite(amount) || amount <= 0) return { error: "اكتب مبلغ استرداد صحيح." };
      refund = { mode, amount: new Prisma.Decimal(amount.toFixed(2)), method };
    }
  }

  try {
    await prisma.$transaction((tx) =>
      cancelWithRefund(tx, {
        tenantId,
        bookingId,
        userId,
        reason,
        refund,
        ownerDecision: role === "OWNER",
      }),
    );
  } catch (e) {
    return moneyError(e, "cancelBooking");
  }

  done();
  return { ok: true };
}

// ───────────── تسجيل استرداد (لحجز ملغي / بعد الإلغاء) ─────────────
export async function refundBooking(
  bookingId: string,
  input: { amount: number; method: string; note?: string },
): Promise<BookingsState> {
  const { tenantId, role } = await requireActivePage();
  const userId = await currentUserId();

  if (role !== "OWNER") return { error: "تسجيل الاسترداد لصاحب المنشأة بس." };
  if (!isRefundMethod(input?.method)) return { error: "اختار طريقة الاسترداد." };

  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) return { error: "اكتب مبلغ استرداد صحيح." };

  const note = String(input.note ?? "").trim().slice(0, 200) || null;

  try {
    await prisma.$transaction((tx) =>
      refundInTx(tx, {
        tenantId,
        bookingId,
        userId,
        amount: new Prisma.Decimal(amount.toFixed(2)),
        method: input.method as "CASH",
        note,
      }),
    );
  } catch (e) {
    return moneyError(e, "refundBooking");
  }

  done();
  return { ok: true };
}

// ───────────── قفل موضوع فلوس حجز ملغي (من غير استرداد) ─────────────
export async function closeRefundCase(
  bookingId: string,
  note?: string,
): Promise<BookingsState> {
  const { tenantId, role } = await requireActivePage();
  const userId = await currentUserId();

  if (role !== "OWNER") return { error: "قفل الحالة لصاحب المنشأة بس." };

  const cleanNote = String(note ?? "").trim().slice(0, 200) || null;

  try {
    await prisma.$transaction((tx) =>
      closeCaseInTx(tx, { tenantId, bookingId, userId, note: cleanNote }),
    );
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_FOUND") {
      done();
      return { error: "الحالة دي اتقفلت قبل كده أو الحجز غير موجود." };
    }
    return moneyError(e, "closeRefundCase");
  }

  done();
  return { ok: true };
}

// ───────────── تثبيت حجز اتلغى بانتهاء المهلة (لو الميعاد لسه فاضي) ─────────────
const REVIVE_ERRORS: Record<string, string> = {
  NOT_FOUND: "الحجز ده اتحسم قبل كده ومش متاح للتثبيت.",
  PAST: "ميعاد الحجز عدّى.",
  NO_TRANSFER: "مفيش تحويل معلّق يتثبّت على الحجز ده.",
  TOO_MUCH: "مبلغ التحويل هيعدّي إجمالي الحجز. راجع الحجز.",
  SLOT_TAKEN: "الميعاد اتحجز لحد تاني. رجّع الفلوس للعميل.",
};

export async function reviveBooking(bookingId: string): Promise<BookingsState> {
  const { tenantId } = await requireActivePage();
  const userId = await currentUserId();

  try {
    await prisma.$transaction((tx) => reviveInTx(tx, { tenantId, bookingId, userId }));
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    if (REVIVE_ERRORS[code]) {
      done();
      return { error: REVIVE_ERRORS[code] };
    }
    console.error("reviveBooking error:", e);
    return { error: "حصل خطأ. حاول تاني." };
  }

  done();
  return { ok: true };
}

// ───────────── لم يحضر ─────────────
export async function markNoShow(bookingId: string): Promise<BookingsState> {
  const { tenantId } = await requireActivePage();
  const userId = await currentUserId();

  const changed = await prisma.$transaction(async (tx) => {
    const r = await tx.booking.updateMany({
      where: {
        id: bookingId,
        tenantId,
        status: "CONFIRMED",
        startsAt: { lt: new Date() },
      },
      data: { status: "NO_SHOW" },
    });
    if (r.count === 1) {
      await writeAudit(tx, {
        tenantId,
        userId,
        entity: "Booking",
        entityId: bookingId,
        action: "no_show",
        before: { status: "CONFIRMED" },
        after: { status: "NO_SHOW" },
      });
    }
    return r.count === 1;
  });

  if (!changed) return { error: "تقدر تسجّل 'لم يحضر' بعد ميعاد الحجز بس." };
  done();
  return { ok: true };
}

// ───────────── اكتمل (تسجيل يدوي بعد ما الحجز يبدأ) ─────────────
export async function completeBooking(bookingId: string): Promise<BookingsState> {
  const { tenantId } = await requireActivePage();
  const userId = await currentUserId();

  const changed = await prisma.$transaction(async (tx) => {
    const r = await tx.booking.updateMany({
      where: {
        id: bookingId,
        tenantId,
        status: "CONFIRMED",
        paymentStatus: "PAID",
        startsAt: { lt: new Date() },
      },
      data: { status: "COMPLETED" },
    });
    if (r.count === 1) {
      await writeAudit(tx, {
        tenantId,
        userId,
        entity: "Booking",
        entityId: bookingId,
        action: "completed",
        before: { status: "CONFIRMED" },
        after: { status: "COMPLETED" },
      });
    }
    return r.count === 1;
  });

  if (!changed) {
    return {
      error:
        "تقدر تسجّل 'اكتمل' للحجز المؤكد والمدفوع بالكامل بعد ميعاد بدايته.",
    };
  }
  done();
  return { ok: true };
}

// ───────────── تحصيل مبلغ كاش ─────────────
export async function collectCash(
  bookingId: string,
  amount: number,
): Promise<BookingsState> {
  const { tenantId } = await requireActivePage();
  const userId = await currentUserId();

  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: "اكتب مبلغ صحيح." };
  }

  try {
    await prisma.$transaction((tx) =>
      addCash(tx, {
        tenantId,
        bookingId,
        amount: new Prisma.Decimal(amount.toFixed(2)),
        userId,
      }),
    );
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    if (code === "CANCELLED") return { error: "الحجز ملغي." };
    if (code === "TOO_MUCH") return { error: "المبلغ أكبر من المتبقي." };
    if (code === "NOT_FOUND") return { error: "الحجز غير موجود." };
    console.error("collectCash error:", e);
    return { error: "حصل خطأ. حاول تاني." };
  }

  done();
  return { ok: true };
}

// ───────────── حجز يدوي ─────────────
export async function createManualBooking(
  _prev: BookingsState,
  formData: FormData,
): Promise<BookingsState> {
  const { tenantId } = await requireActivePage();
  const userId = await currentUserId();

  const fieldId = String(formData.get("fieldId") ?? "");
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const durationMin = Number(formData.get("durationMin"));
  const customerName = String(formData.get("customerName") ?? "").trim();
  const customerPhone = normalizePhone(
    String(formData.get("customerPhone") ?? ""),
  );
  const priceRaw = String(formData.get("price") ?? "").trim();
  const paidRaw = String(formData.get("paidNow") ?? "").trim();

  const m = /^(\d{2}):(\d{2})$/.exec(time);
  if (!fieldId || !isValidDate(date) || !m) {
    return { error: "بيانات الحجز غير صحيحة." };
  }
  const startMin = Number(m[1]) * 60 + Number(m[2]);

  if (
    !Number.isInteger(durationMin) ||
    durationMin <= 0 ||
    durationMin % 15 !== 0
  ) {
    return { error: "المدة غير صحيحة." };
  }
  if (customerName.length < 2) return { error: "اكتب اسم العميل." };
  if (!/^01[0125]\d{8}$/.test(customerPhone)) {
    return { error: "رقم الموبايل غير صحيح." };
  }

  const priceOverride = priceRaw === "" ? null : Number(priceRaw);
  const paidNow = paidRaw === "" ? 0 : Number(paidRaw);
  if (priceOverride !== null && (!Number.isFinite(priceOverride) || priceOverride < 0)) {
    return { error: "السعر غير صحيح." };
  }
  if (!Number.isFinite(paidNow) || paidNow < 0) {
    return { error: "المبلغ المدفوع غير صحيح." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const field = await tx.field.findFirst({
        where: { id: fieldId, tenantId, isActive: true },
        select: {
          id: true,
          pricePerHour: true,
          tenant: { select: { timezone: true } },
        },
      });
      if (!field) throw new Error("FIELD_NOT_FOUND");

      // قفل على الملعب عشان مفيش حجزين في نفس اللحظة
      await tx.$queryRaw`
        SELECT 1 FROM (
          SELECT pg_advisory_xact_lock(hashtextextended(${field.id}, 0))
        ) AS lock_result
      `;

      const tz = field.tenant.timezone;
      const startsAt = getZonedDateTimeUtc(date, startMin, tz);
      const endsAt = getZonedDateTimeUtc(date, startMin + durationMin, tz);
      const now = new Date();

      // نلغي الحجوزات المؤقتة المنتهية اللي بتتقاطع
      await tx.booking.updateMany({
        where: {
          tenantId,
          fieldId: field.id,
          status: "PENDING",
          holdExpiresAt: { lt: now },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
        },
        data: {
          status: "CANCELLED",
          cancelledAt: now,
          cancelReason: "انتهت مهلة مراجعة المقدم",
        },
      });

      const conflict = await tx.booking.findFirst({
        where: {
          tenantId,
          fieldId: field.id,
          status: { in: ["PENDING", "CONFIRMED"] },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
        },
        select: { id: true },
      });
      if (conflict) throw new Error("BOOKING_CONFLICT");

      // السعر
      const dateObj = new Date(`${date}T00:00:00.000Z`);
      const dayOfWeek = dateObj.getUTCDay();

      let total = priceOverride;
      if (total === null) {
        const rules = await tx.pricingRule.findMany({
          where: {
            tenantId,
            isActive: true,
            AND: [
              { OR: [{ fieldId: field.id }, { fieldId: null }] },
              { OR: [{ dayOfWeek }, { dayOfWeek: null }] },
              { OR: [{ validFrom: null }, { validFrom: { lte: dateObj } }] },
              { OR: [{ validTo: null }, { validTo: { gte: dateObj } }] },
            ],
          },
        });
        const priceRules: PriceRule[] = rules.map((r) => ({
          fieldId: r.fieldId,
          dayOfWeek: r.dayOfWeek,
          fromMin: r.fromMin,
          toMin: r.toMin,
          pricePerHour: Number(r.pricePerHour),
          priority: r.priority,
        }));
        total = calcPrice(
          priceRules,
          field.id,
          dayOfWeek,
          startMin,
          durationMin,
          field.pricePerHour != null ? Number(field.pricePerHour) : null,
        );
      }
      if (total === null) throw new Error("NO_PRICE");
      if (paidNow > total) throw new Error("PAID_TOO_MUCH");

      const customer = await tx.customer.upsert({
        where: { tenantId_phone: { tenantId, phone: customerPhone } },
        update: { name: customerName },
        create: { tenantId, name: customerName, phone: customerPhone },
        select: { id: true },
      });

      const booking = await tx.booking.create({
        data: {
          tenantId,
          fieldId: field.id,
          customerId: customer.id,
          startsAt,
          endsAt,
          status: "CONFIRMED",
          source: "MANUAL",
          paymentStatus:
            paidNow <= 0 ? "UNPAID" : paidNow >= total ? "PAID" : "PARTIAL",
          totalPrice: new Prisma.Decimal(total),
          depositAmount: new Prisma.Decimal(depositOf(total)),
          paidAmount: new Prisma.Decimal(paidNow),
          createdById: userId,
        },
        select: { id: true },
      });

      if (paidNow > 0) {
        await tx.payment.create({
          data: {
            tenantId,
            bookingId: booking.id,
            kind: "PAYMENT",
            method: "CASH",
            status: "SUCCEEDED",
            amount: new Prisma.Decimal(paidNow),
            receivedById: userId,
            note: "مدفوع وقت الحجز اليدوي",
          },
        });
      }
    });
  } catch (e) {
    if (isOverlapError(e)) return { error: "الميعاد ده محجوز بالفعل." };
    const messages: Record<string, string> = {
      FIELD_NOT_FOUND: "الملعب غير موجود أو موقوف.",
      BOOKING_CONFLICT: "الميعاد ده محجوز بالفعل.",
      NO_PRICE: "السعر غير محدد، اكتبه يدوي.",
      PAID_TOO_MUCH: "المبلغ المدفوع أكبر من إجمالي الحجز.",
    };
    const code = e instanceof Error ? e.message : "";
    if (messages[code]) return { error: messages[code] };
    console.error("createManualBooking error:", e);
    return { error: "حصل خطأ. حاول تاني." };
  }

  done();
  return { ok: true };
}