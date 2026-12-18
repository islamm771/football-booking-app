
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type SubscribeBody = {
  token?: string;
  subscription?: {
    endpoint?: string;
    expirationTime?: number | null;
    keys?: {
      p256dh?: string;
      auth?: string;
    };
  };
};

function errorResponse(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as SubscribeBody;

    const subscription = body.subscription;
    const endpoint = subscription?.endpoint;
    const p256dh = subscription?.keys?.p256dh;
    const auth = subscription?.keys?.auth;
    const expirationTime = subscription?.expirationTime;

    if (
      !endpoint ||
      !p256dh ||
      !auth ||
      typeof endpoint !== "string" ||
      typeof p256dh !== "string" ||
      typeof auth !== "string"
    ) {
      return errorResponse("بيانات الاشتراك غير صحيحة.");
    }

    // التأكد من صحة رابط الاشتراك
    let endpointUrl: URL;

    try {
      endpointUrl = new URL(endpoint);
    } catch {
      return errorResponse("رابط الاشتراك غير صحيح.");
    }

    if (endpointUrl.protocol !== "https:") {
      return errorResponse("رابط الاشتراك غير آمن.");
    }

    if (
      expirationTime !== null &&
      expirationTime !== undefined &&
      (!Number.isSafeInteger(expirationTime) || expirationTime < 0)
    ) {
      return errorResponse("تاريخ انتهاء الاشتراك غير صحيح.");
    }

    let tenantId: string;
    let userId: string | null = null;
    let customerId: string | null = null;

    // =====================================
    // Customer subscription
    // =====================================
    if (body.token) {
      if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          body.token,
        )
      ) {
        return errorResponse("رابط الحجز غير صحيح.");
      }

      const booking = await prisma.booking.findUnique({
        where: { publicToken: body.token },
        select: {
          tenantId: true,
          customerId: true,
          source: true,
          status: true,
          tenant: {
            select: { status: true },
          },
        },
      });

      if (
        !booking ||
        !booking.customerId ||
        booking.source === "BLOCK" ||
        booking.status === "CANCELLED" ||
        booking.tenant.status !== "ACTIVE"
      ) {
        return errorResponse("الحجز غير موجود أو غير متاح.", 404);
      }

      tenantId = booking.tenantId;
      customerId = booking.customerId;
    } else {
      // =====================================
      // Owner subscription
      // =====================================
      const session = await getServerSession(authOptions);

      const sessionUser = session?.user as
        | { id?: string; tenantId?: string; role?: string }
        | undefined;

      if (!sessionUser?.id || !sessionUser.tenantId) {
        return errorResponse("يجب تسجيل الدخول أولاً.", 401);
      }

      if (sessionUser.role !== "OWNER") {
        return errorResponse("غير مسموح لك بتفعيل الإشعارات.", 403);
      }

      const owner = await prisma.user.findFirst({
        where: {
          id: sessionUser.id,
          tenantId: sessionUser.tenantId,
          role: "OWNER",
          isActive: true,
          tenant: {
            status: "ACTIVE",
          },
        },
        select: {
          id: true,
          tenantId: true,
        },
      });

      if (!owner?.tenantId) {
        return errorResponse("الحساب غير نشط.", 403);
      }

      tenantId = owner.tenantId;
      userId = owner.id;
    }

    // =====================================
    // Save device subscription
    // =====================================
    const existing = await prisma.pushSubscription.findUnique({
      where: { endpoint },
      select: {
        id: true,
        tenantId: true,
        userId: true,
        customerId: true,
      },
    });

    // لا تسمح باستخدام اشتراك جهاز مرتبط بحساب آخر
    if (
      existing &&
      (existing.tenantId !== tenantId ||
        existing.userId !== userId ||
        existing.customerId !== customerId)
    ) {
      return errorResponse(
        "هذا الجهاز مرتبط بحساب آخر. ألغِ اشتراكه السابق أولاً.",
        409,
      );
    }

    const data = {
      tenantId,
      userId,
      customerId,
      endpoint,
      p256dh,
      auth,
      expirationTime:
        expirationTime == null ? null : BigInt(expirationTime),
      lastUsedAt: new Date(),
    };

    if (existing) {
      await prisma.pushSubscription.update({
        where: { id: existing.id },
        data,
      });
    } else {
      await prisma.pushSubscription.create({
        data,
      });
    }

    return NextResponse.json({
      success: true,
      message: "تم تفعيل الإشعارات بنجاح.",
    });
  } catch (error) {
    console.error("Push subscribe error:", error);

    return NextResponse.json(
      { error: "حصل خطأ أثناء تفعيل الإشعارات." },
      { status: 500 },
    );
  }
}
