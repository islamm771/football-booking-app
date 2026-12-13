"use server";

import { prisma } from "@/lib/prisma";
import { requireActivePage } from "@/lib/tenant-guards";
import { revalidatePath } from "next/cache";
import { z } from "zod";

export type SettingsState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

function toLatinDigits(s: string) {
  return s.replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)));
}

function normalizePhone(s: string) {
  let d = toLatinDigits(s).replace(/\D/g, "");
  if (d.startsWith("20") && d.length === 12) d = "0" + d.slice(2);
  return d;
}

const emptyToNull = (v: string) => (v === "" ? null : v);

const wallet = z
  .string()
  .trim()
  .transform((v) => (v === "" ? "" : normalizePhone(v)))
  .refine((v) => v === "" || /^01[0125]\d{8}$/.test(v), "اكتب رقم موبايل مصري صحيح")
  .transform(emptyToNull);

// إنستا باي: رقم موبايل أو عنوان دفع زي name@instapay
const instapay = z
  .string()
  .trim()
  .transform((v) => (v.includes("@") ? v.toLowerCase() : v === "" ? "" : normalizePhone(v)))
  .refine(
    (v) => v === "" || /^01[0125]\d{8}$/.test(v) || /^[a-z0-9._-]+@[a-z]+$/.test(v),
    "اكتب رقم موبايل أو عنوان إنستا باي صحيح (مثال: name@instapay)",
  )
  .transform(emptyToNull);

const Schema = z.object({
  address: z.string().trim().max(200).transform(emptyToNull),
  city: z.string().trim().max(60).transform(emptyToNull),
  phone: wallet,
  instapayNumber: instapay,
  vodafoneCashNumber: wallet,
  orangeCashNumber: wallet,
});

export async function updateSettings(
  _prev: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const { tenantId, role } = await requireActivePage();
  if (role !== "OWNER") return { error: "صاحب المنشأة بس هو اللي يقدر يعدّل." };

  const parsed = Schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const d = parsed.data;

  if (!d.instapayNumber && !d.vodafoneCashNumber && !d.orangeCashNumber) {
    return {
      error: "لازم تضيف رقم واحد على الأقل، عشان العملاء يعرفوا يحوّلوا المقدم.",
    };
  }

  await prisma.tenant.update({ where: { id: tenantId }, data: d });

  revalidatePath("/dashboard/settings");
  return { ok: true };
}