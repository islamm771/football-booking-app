
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validation";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const formData = await request.formData();

  const parsed = registerSchema.safeParse(
    Object.fromEntries(formData)
  );

  if (!parsed.success) {
    return NextResponse.json(
      { fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const email = d.email.toLowerCase().trim();

  const [emailTaken, slugTaken] = await Promise.all([
    prisma.user.findUnique({
      where: { email },
      select: { id: true },
    }),
    prisma.tenant.findUnique({
      where: { slug: d.slug },
      select: { id: true },
    }),
  ]);

  if (emailTaken) {
    return NextResponse.json(
      { fieldErrors: { email: ["البريد ده مسجل قبل كده"] } },
      { status: 409 }
    );
  }

  if (slugTaken) {
    return NextResponse.json(
      { fieldErrors: { slug: ["الرابط ده مستخدم، اختار رابط تاني"] } },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(d.password, 12);

  try {
    await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: d.tenantName,
          slug: d.slug,
          phone: d.phone,
          city: d.city || null,
          status: "PENDING",
        },
      });

      const user = await tx.user.create({
        data: {
          tenantId: tenant.id,
          name: d.ownerName,
          email,
          phone: d.phone,
          passwordHash,
          role: "OWNER",
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId: tenant.id,
          userId: user.id,
          entity: "Tenant",
          entityId: tenant.id,
          action: "register",
        },
      });
    });

    return NextResponse.json({ success: true });
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "البريد أو رابط المنشأة مستخدم بالفعل" },
        { status: 409 }
      );
    }

    console.error("Registration error:", e);

    return NextResponse.json(
      { error: "حدث خطأ أثناء التسجيل" },
      { status: 500 }
    );
  }
}
