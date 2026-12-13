"use server";

import { authOptions } from "@/lib/auth"; // عدّل المسار لو مختلف
import { notifyCustomerConfirmed } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { requireActivePage } from "@/lib/tenant-guards";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { after } from "next/server";

export type ReviewResult = { ok?: boolean; error?: string };

export async function reviewPayment(
  paymentId: string,
  action: "confirm" | "reject",
): Promise<ReviewResult> {
  const { tenantId } = await requireActivePage();
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id ?? null;

  // ① بنحفظ id الحجز هنا عشان نبعت الرسالة بعد ما الـ transaction تنجح
  let confirmedBookingId: string | null = null;

  try {
    await prisma.$transaction(async (tx) => {
      const pay = await tx.payment.findFirst({
        where: { id: paymentId, tenantId, kind: "PAYMENT", status: "PENDING" },
        include: { booking: true },
      });

      if (!pay) throw new Error("NOT_FOUND");

      if (action === "reject") {
        await tx.payment.update({
          where: { id: pay.id },
          data: { status: "FAILED", receivedById: userId },
        });

        if (pay.booking.status === "PENDING") {
          await tx.booking.update({
            where: { id: pay.bookingId },
            data: {
              status: "CANCELLED",
              cancelledAt: new Date(),
              cancelledById: userId,
              cancelReason: "تم رفض التحويل",
              holdExpiresAt: null,
            },
          });
        }
        return;
      }

      // ───── تأكيد ─────
      if (pay.booking.status === "CANCELLED") throw new Error("CANCELLED");

      await tx.payment.update({
        where: { id: pay.id },
        data: { status: "SUCCEEDED", receivedById: userId, paidAt: new Date() },
      });

      const b = await tx.booking.update({
        where: { id: pay.bookingId },
        data: { paidAmount: { increment: pay.amount } },
      });

      const fullyPaid = b.paidAmount.gte(b.totalPrice);
      const depositPaid = b.paidAmount.gte(b.depositAmount);

      await tx.booking.update({
        where: { id: b.id },
        data: {
          paymentStatus: fullyPaid ? "PAID" : "PARTIAL",
          ...(b.status === "PENDING" && depositPaid
            ? { status: "CONFIRMED", holdExpiresAt: null }
            : {}),
        },
      });

      // ② هنا بنسجّل إن الحجز اتأكد
      confirmedBookingId = b.id;
    });
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    if (code === "NOT_FOUND") {
      revalidatePath("/dashboard/payments");
      return { error: "التحويل ده اتراجع قبل كده." };
    }
    if (code === "CANCELLED") {
      return {
        error:
          "الحجز اتلغى (المهلة خلصت أو الميعاد اتحجز). كلّم العميل ورجّعله فلوسه.",
      };
    }
    console.error("reviewPayment error:", e);
    return { error: "حصل خطأ. حاول تاني." };
  }

  // ③ إرسال رسالة واتساب للعميل بعد ما الرد يرجع (من غير ما نأخر الصفحة)
  if (confirmedBookingId) {
    const id: string = confirmedBookingId;
    after(() => notifyCustomerConfirmed(id));
  }

  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard");
  return { ok: true };
}