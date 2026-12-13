"use server";

import { Prisma } from "@/generated/prisma/client";
import { authOptions } from "@/lib/auth"; // عدّل المسار لو مختلف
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

// ───────────── إلغاء حجز ─────────────
export async function cancelBooking(bookingId: string): Promise<BookingsState> {
  const { tenantId } = await requireActivePage();
  const userId = await currentUserId();

  const r = await prisma.booking.updateMany({
    where: {
      id: bookingId,
      tenantId,
      status: { in: ["PENDING", "CONFIRMED"] },
    },
    data: {
      status: "CANCELLED",
      cancelledAt: new Date(),
      cancelledById: userId,
      cancelReason: "إلغاء من صاحب المنشأة",
      holdExpiresAt: null,
    },
  });

  if (!r.count) return { error: "الحجز ده مش ممكن يتلغي." };
  done();
  return { ok: true };
}

// ───────────── لم يحضر ─────────────
export async function markNoShow(bookingId: string): Promise<BookingsState> {
  const { tenantId } = await requireActivePage();

  const r = await prisma.booking.updateMany({
    where: {
      id: bookingId,
      tenantId,
      status: "CONFIRMED",
      startsAt: { lt: new Date() },
    },
    data: { status: "NO_SHOW" },
  });

  if (!r.count) return { error: "تقدر تسجّل 'لم يحضر' بعد ميعاد الحجز بس." };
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
    await prisma.$transaction(async (tx) => {
      const b = await tx.booking.findFirst({
        where: { id: bookingId, tenantId },
      });
      if (!b) throw new Error("NOT_FOUND");
      if (b.status === "CANCELLED") throw new Error("CANCELLED");

      const remaining = b.totalPrice.minus(b.paidAmount);
      if (new Prisma.Decimal(amount).gt(remaining)) throw new Error("TOO_MUCH");

      await tx.payment.create({
        data: {
          tenantId,
          bookingId,
          kind: "PAYMENT",
          method: "CASH",
          status: "SUCCEEDED",
          amount: new Prisma.Decimal(amount),
          receivedById: userId,
          note: "تحصيل كاش في الملعب",
        },
      });

      const updated = await tx.booking.update({
        where: { id: bookingId },
        data: { paidAmount: { increment: new Prisma.Decimal(amount) } },
      });

      const fullyPaid = updated.paidAmount.gte(updated.totalPrice);
      const depositPaid = updated.paidAmount.gte(updated.depositAmount);

      await tx.booking.update({
        where: { id: bookingId },
        data: {
          paymentStatus: fullyPaid ? "PAID" : "PARTIAL",
          ...(updated.status === "PENDING" && depositPaid
            ? { status: "CONFIRMED", holdExpiresAt: null }
            : {}),
        },
      });
    });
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