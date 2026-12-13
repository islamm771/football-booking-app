// "use server";

// import { Prisma } from "@/generated/prisma/client";
// import { prisma } from "@/lib/prisma";
// import { registerSchema } from "@/lib/validation";
// import bcrypt from "bcryptjs";
// import { redirect } from "next/navigation";

// export type RegisterState = {
//   error?: string;
//   fieldErrors?: Record<string, string[] | undefined>;
// };

// export async function registerOwner(
//   _prev: RegisterState,
//   formData: FormData
// ): Promise<RegisterState> {
//   const parsed = registerSchema.safeParse(Object.fromEntries(formData));
//   if (!parsed.success) {
//     return { fieldErrors: parsed.error.flatten().fieldErrors };
//   }
//   const d = parsed.data;

//   const [emailTaken, slugTaken] = await Promise.all([
//     prisma.user.findUnique({ where: { email: d.email }, select: { id: true } }),
//     prisma.tenant.findUnique({ where: { slug: d.slug }, select: { id: true } }),
//   ]);
//   if (emailTaken) return { fieldErrors: { email: ["البريد ده مسجل قبل كده"] } };
//   if (slugTaken) return { fieldErrors: { slug: ["الرابط ده مستخدم، اختار رابط تاني"] } };

//   const passwordHash = await bcrypt.hash(d.password, 12);

//   try {
//     await prisma.$transaction(async (tx) => {
//       const tenant = await tx.tenant.create({
//         data: {
//           name: d.tenantName,
//           slug: d.slug,
//           phone: d.phone,
//           city: d.city || null,
//           status: "PENDING", // waits for platform admin approval
//         },
//       });
//       const user = await tx.user.create({
//         data: {
//           tenantId: tenant.id,
//           name: d.ownerName,
//           email: d.email,
//           phone: d.phone,
//           passwordHash,
//           role: "OWNER",
//         },
//       });
//       await tx.auditLog.create({
//         data: {
//           tenantId: tenant.id,
//           userId: user.id,
//           entity: "Tenant",
//           entityId: tenant.id,
//           action: "register",
//         },
//       });
//     });
//   } catch (e) {
//     // race condition: someone took the email/slug between the check and the insert
//     if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
//       return { error: "البريد أو رابط المنشأة مستخدم بالفعل" };
//     }
//     throw e;
//   }

//   redirect("/login?registered=1"); // must stay outside try/catch
// }
