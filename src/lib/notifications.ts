import { prisma } from "@/lib/prisma";
import { sendTemplate } from "@/lib/whatsapp";

const methodLabels: Record<string, string> = {
  INSTAPAY: "إنستا باي",
  VODAFONE_CASH: "فودافون كاش",
  ORANGE_CASH: "أورانج كاش",
  CASH: "كاش",
  ONLINE: "أونلاين",
};

const num = (n: unknown) => Number(n).toLocaleString("en-US");

async function load(bookingId: string) {
  return prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      field: true,
      customer: true,
      tenant: true,
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
}

function fmtParts(d: Date, tz: string) {
  return {
    date: d.toLocaleDateString("ar-EG", {
      timeZone: tz,
      weekday: "long",
      day: "numeric",
      month: "long",
    }),
    time: d.toLocaleTimeString("ar-EG", {
      timeZone: tz,
      hour: "numeric",
      minute: "2-digit",
    }),
  };
}

/** صاحب الملعب: فيه حجز وتحويل محتاج تأكيد */
export async function notifyOwnerNewTransfer(bookingId: string) {
  const b = await load(bookingId);
  if (!b || !b.customer) return;

  // رقم صاحب المنشأة: رقم التواصل، وإلا رقم الـ OWNER
  let to = b.tenant.phone;
  if (!to) {
    const owner = await prisma.user.findFirst({
      where: { tenantId: b.tenantId, role: "OWNER", phone: { not: null } },
      select: { phone: true },
    });
    to = owner?.phone ?? null;
  }
  if (!to) return;

  const p = b.payments[0];
  const { date, time } = fmtParts(b.startsAt, b.tenant.timezone);

  await sendTemplate(to, "new_booking_transfer", [
    b.customer.name,
    b.customer.phone,
    b.field.name,
    date,
    time,
    num(p?.amount ?? b.depositAmount),
    methodLabels[p?.method ?? ""] ?? "تحويل",
    p?.gatewayRef ?? p?.senderRef ?? "-",
  ]);
}

/** العميل: الحجز اتأكد */
export async function notifyCustomerConfirmed(bookingId: string) {
  const b = await load(bookingId);
  if (!b || !b.customer || b.status !== "CONFIRMED") return;

  const { date, time } = fmtParts(b.startsAt, b.tenant.timezone);
  const remaining = Math.max(0, Number(b.totalPrice) - Number(b.paidAmount));

  await sendTemplate(b.customer.phone, "booking_confirmed", [
    b.field.name,
    date,
    time,
    num(b.paidAmount),
    num(remaining),
  ]);
}