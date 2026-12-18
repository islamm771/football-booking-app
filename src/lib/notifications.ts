
import { sendPush } from "@/lib/notifications/push";
import { prisma } from "@/lib/prisma";
import { sendTemplate } from "@/lib/whatsapp";

const methodLabels: Record<string, string> = {
  INSTAPAY: "إنستا باي",
  VODAFONE_CASH: "فودافون كاش",
  ORANGE_CASH: "أورانج كاش",
  CASH: "كاش",
  ONLINE: "أونلاين",
};

const num = (n: unknown) =>
  Number(n).toLocaleString("en-US");

async function load(bookingId: string) {
  return prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      field: true,
      customer: true,
      tenant: true,
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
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

/** صاحب الملعب: فيه تحويل محتاج تأكيد */
export async function notifyOwnerNewTransfer(bookingId: string) {
  const b = await load(bookingId);
  if (!b || !b.customer) return;

  const owners = await prisma.user.findMany({
    where: {
      tenantId: b.tenantId,
      role: "OWNER",
      isActive: true,
    },
    select: {
      id: true,
      phone: true,
    },
  });

  const p = b.payments[0];
  const { date, time } = fmtParts(
    b.startsAt,
    b.tenant.timezone,
  );

  // Web Push لكل أجهزة صاحب الملعب
  await sendPush(
    {
      tenantId: b.tenantId,
      userId: { in: owners.map((owner) => owner.id) },
      customerId: null,
    },
    {
      title: "تحويل جديد محتاج مراجعة",
      body: `${b.customer.name} - ${b.field.name} - ${date} ${time}`,
      url: "/dashboard/payments",
      tag: `new-transfer-${b.id}`,
    },
  );

  // WhatsApp
  const to =
    b.tenant.phone ||
    owners.find((owner) => owner.phone)?.phone;

  if (!to) return;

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

  if (!b || !b.customer || b.status !== "CONFIRMED") {
    return;
  }

  const { date, time } = fmtParts(
    b.startsAt,
    b.tenant.timezone,
  );

  const remaining = Math.max(
    0,
    Number(b.totalPrice) - Number(b.paidAmount),
  );

  // Web Push لكل أجهزة العميل
  await sendPush(
    {
      tenantId: b.tenantId,
      customerId: b.customer.id,
      userId: null,
    },
    {
      title: "تم تأكيد حجزك ⚽",
      body: `${b.field.name} - ${date} الساعة ${time}`,
      url: `/bookings/${b.publicToken}`,
      tag: `booking-confirmed-${b.id}`,
    },
  );

  // WhatsApp
  await sendTemplate(b.customer.phone, "booking_confirmed", [
    b.field.name,
    date,
    time,
    num(b.paidAmount),
    num(remaining),
  ]);
}
