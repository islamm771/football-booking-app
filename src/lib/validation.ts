import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const registerSchema = z.object({
  ownerName: z.string().trim().min(2, "اكتب اسمك"),
  email: z.string().trim().toLowerCase().email("بريد إلكتروني غير صحيح"),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\s-]{8,20}$/, "رقم هاتف غير صحيح"),
  password: z.string().min(8, "كلمة المرور 8 أحرف على الأقل"),
  tenantName: z.string().trim().min(2, "اكتب اسم المنشأة"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "حروف إنجليزية صغيرة وأرقام وشرطات فقط")
    .min(3, "3 أحرف على الأقل")
    .max(40),
  city: z.string().trim().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
