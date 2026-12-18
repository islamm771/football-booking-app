"use server";

import { Prisma } from "@/generated/prisma/client";
import { holdExpiresAt as computeHoldExpiry, isTooLate } from "@/lib/hold";
import { notifyOwnerNewTransfer } from "@/lib/notifications";
import { calcPrice, depositOf, type PriceRule } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";
import { getZonedDateTimeUtc, isValidDate } from "@/lib/utils";
import { after } from "next/server";

export type BookingActionState = {
  error?: string;
  bookingId?: string;
  totalPrice?: number;
  depositAmount?: number;
  /** آخر وقت لمراجعة التحويل (ISO) */
  holdExpiresAt?: string;
  /** رابط صفحة حالة الحجز للعميل */
  statusPath?: string;
};

const TRANSFER_METHODS = ["INSTAPAY", "VODAFONE_CASH", "ORANGE_CASH"] as const;
type TransferMethod = (typeof TRANSFER_METHODS)[number];

// أقصى عدد حجوزات مستنية مراجعة لنفس رقم الموبايل في نفس المنشأة (حماية من قفل المواعيد)
const MAX_OPEN_HOLDS_PER_PHONE = 2;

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

export async function createOnlineBooking(
  _prevState: BookingActionState,
  formData: FormData,
): Promise<BookingActionState> {
  const fieldId = String(formData.get("fieldId") ?? "");
  const date = String(formData.get("date") ?? "");
  const customerName = String(formData.get("customerName") ?? "").trim();
  const customerPhone = normalizePhone(
    String(formData.get("customerPhone") ?? ""),
  );
  const paymentMethod = String(
    formData.get("paymentMethod") ?? "",
  ) as TransferMethod;
  const transactionRef = String(formData.get("transactionRef") ?? "").trim();

  const startMin = Number(formData.get("startMin"));
  const durationMin = Number(formData.get("durationMin"));

  if (!fieldId || !isValidDate(date)) {
    return { error: "بيانات الحجز غير صحيحة." };
  }

  if (customerName.length < 2) {
    return { error: "اكتب اسمك." };
  }

  if (!/^01[0125]\d{8}$/.test(customerPhone)) {
    return { error: "رقم الموبايل غير صحيح." };
  }

  if (
    !Number.isInteger(startMin) ||
    !Number.isInteger(durationMin) ||
    startMin < 0 ||
    startMin % 15 !== 0 ||
    durationMin <= 0 ||
    durationMin % 15 !== 0
  ) {
    return { error: "اختار موعد ومدة صحيحة." };
  }

  if (!TRANSFER_METHODS.includes(paymentMethod)) {
    return { error: "اختار طريقة دفع صحيحة." };
  }

  if (transactionRef.length < 4 || transactionRef.length > 60) {
    return { error: "اكتب رقم عملية التحويل." };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const field = await tx.field.findFirst({
        where: {
          id: fieldId,
          isActive: true,
          tenant: { is: { status: "ACTIVE" } },
        },
        select: {
          id: true,
          tenantId: true,
          minDurationMinutes: true,
          durationStepMinutes: true,
          pricePerHour: true,
          tenant: {
            select: {
              timezone: true,
              instapayNumber: true,
              vodafoneCashNumber: true,
              orangeCashNumber: true,
            },
          },
        },
      });

      if (!field) throw new Error("FIELD_NOT_FOUND");

      if (
        durationMin < field.minDurationMinutes ||
        (durationMin - field.minDurationMinutes) % field.durationStepMinutes !==
          0
      ) {
        throw new Error("INVALID_DURATION");
      }

      const walletByMethod: Record<TransferMethod, string | null> = {
        INSTAPAY: field.tenant.instapayNumber,
        VODAFONE_CASH: field.tenant.vodafoneCashNumber,
        ORANGE_CASH: field.tenant.orangeCashNumber,
      };
      if (!walletByMethod[paymentMethod]) {
        throw new Error("WALLET_NOT_CONFIGURED");
      }

      const endMin = startMin + durationMin;

      // منع حجز نفس الملعب بالتزامن
      await tx.$queryRaw`
        SELECT 1
        FROM (
          SELECT pg_advisory_xact_lock(
            hashtextextended(${field.id}, 0)
          )
        ) AS lock_result
      `;

      const dateObj = new Date(`${date}T00:00:00.000Z`);
      const dayOfWeek = dateObj.getUTCDay();

      const availability = await tx.availabilityRule.findFirst({
        where: {
          tenantId: field.tenantId,
          fieldId: field.id,
          dayOfWeek,
          opensAtMin: { lte: startMin },
          closesAtMin: { gte: endMin },
        },
      });

      if (!availability) throw new Error("OUTSIDE_WORKING_HOURS");

      // البداية لازم تبقى على خطوة الملعب من وقت الفتح (الواجهة بتعمل كده، والسيرفر لازم يتأكد)
      if ((startMin - availability.opensAtMin) % field.durationStepMinutes !== 0) {
        throw new Error("INVALID_START");
      }

      const startsAt = getZonedDateTimeUtc(
        date,
        startMin,
        field.tenant.timezone,
      );
      const endsAt = getZonedDateTimeUtc(date, endMin, field.tenant.timezone);

      const now = new Date();
      if (startsAt <= now) throw new Error("PAST_DATE");
      // الحجز أونلاين لحد ساعة قبل الميعاد (الأقرب من كده بالتليفون / يدوي)
      if (isTooLate(now, startsAt)) throw new Error("TOO_LATE");
      const holdUntil = computeHoldExpiry(now, startsAt);

      // إلغاء الحجوزات المؤقتة المنتهية اللي بتتقاطع مع الميعاد (الـ constraint مبيعرفش الوقت)
      await tx.booking.updateMany({
        where: {
          tenantId: field.tenantId,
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

      const openHolds = await tx.booking.count({
        where: {
          tenantId: field.tenantId,
          source: "ONLINE",
          status: "PENDING",
          OR: [{ holdExpiresAt: null }, { holdExpiresAt: { gt: now } }],
          customer: { is: { phone: customerPhone } },
        },
      });
      if (openHolds >= MAX_OPEN_HOLDS_PER_PHONE) throw new Error("TOO_MANY_HOLDS");

      const conflict = await tx.booking.findFirst({
        where: {
          tenantId: field.tenantId,
          fieldId: field.id,
          status: { in: ["PENDING", "CONFIRMED"] },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
        },
        select: { id: true },
      });

      if (conflict) throw new Error("BOOKING_CONFLICT");

      // رقم العملية ميتستخدمش مرتين
      const dupRef = await tx.payment.findFirst({
        where: {
          tenantId: field.tenantId,
          gatewayRef: transactionRef,
          status: { in: ["PENDING", "SUCCEEDED"] },
        },
        select: { id: true },
      });
      if (dupRef) throw new Error("DUPLICATE_REF");

      // السعر (نفس دالة الواجهة)
      const rules = await tx.pricingRule.findMany({
        where: {
          tenantId: field.tenantId,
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

      const total = calcPrice(
        priceRules,
        field.id,
        dayOfWeek,
        startMin,
        durationMin,
        field.pricePerHour != null ? Number(field.pricePerHour) : null,
      );

      if (total == null) throw new Error("PRICE_NOT_FOUND");

      const deposit = depositOf(total);

      const customer = await tx.customer.upsert({
        where: {
          tenantId_phone: {
            tenantId: field.tenantId,
            phone: customerPhone,
          },
        },
        update: {}, // مش بنغيّر اسم عميل موجود بناءً على طلب عام
        create: {
          tenantId: field.tenantId,
          name: customerName,
          phone: customerPhone,
        },
        select: { id: true },
      });

      const booking = await tx.booking.create({
        data: {
          tenantId: field.tenantId,
          fieldId: field.id,
          customerId: customer.id,
          startsAt,
          endsAt,
          status: "PENDING",
          source: "ONLINE",
          paymentStatus: "UNPAID",
          totalPrice: new Prisma.Decimal(total),
          depositAmount: new Prisma.Decimal(deposit),
          paidAmount: new Prisma.Decimal(0),
          holdExpiresAt: holdUntil,
        },
        select: { id: true, publicToken: true },
      });

      await tx.payment.create({
        data: {
          tenantId: field.tenantId,
          bookingId: booking.id,
          kind: "PAYMENT",
          method: paymentMethod,
          status: "PENDING",
          amount: new Prisma.Decimal(deposit),
          gatewayRef: transactionRef,
          note: "في انتظار مراجعة التحويل",
        },
      });

      return { id: booking.id, total, deposit, holdUntil, token: booking.publicToken };
    });

    after(() => notifyOwnerNewTransfer(result.id));

    return {
      bookingId: result.id,
      totalPrice: result.total,
      depositAmount: result.deposit,
      holdExpiresAt: result.holdUntil.toISOString(),
      statusPath: `/booking/${result.token}`,
    };
  } catch (error) {
    if (isOverlapError(error)) {
      return { error: "الموعد تم حجزه بالفعل، اختار موعد تاني." };
    }

    console.error("Create booking error:", error);

    if (error instanceof Error) {
      const messages: Record<string, string> = {
        FIELD_NOT_FOUND: "الملعب غير متاح حاليًا.",
        INVALID_DURATION: "مدة الحجز غير صحيحة.",
        WALLET_NOT_CONFIGURED: "طريقة الدفع دي غير متاحة عند صاحب الملعب.",
        OUTSIDE_WORKING_HOURS: "الموعد خارج مواعيد العمل.",
        PAST_DATE: "لا يمكن الحجز في موعد سابق.",
        TOO_LATE:
          "الحجز أونلاين متاح لحد ساعة قبل الميعاد. كلّم الملعب بالتليفون لو عايز ميعاد أقرب.",
        BOOKING_CONFLICT: "الموعد تم حجزه بالفعل، اختار موعد تاني.",
        PRICE_NOT_FOUND: "السعر غير محدد لهذا الموعد.",
        DUPLICATE_REF: "رقم العملية ده مستخدم قبل كده.",
        INVALID_START: "وقت البداية غير صحيح، اختار من المواعيد المتاحة.",
        TOO_MANY_HOLDS:
          "عندك حجوزات مستنية مراجعة التحويل. استنى لما تتأكد أو تتلغي قبل ما تحجز تاني.",
      };

      if (messages[error.message]) {
        return { error: messages[error.message] };
      }
    }

    return { error: "حصل خطأ أثناء إنشاء الحجز. حاول مرة تانية." };
  }
}