import { DAY_LABEL, normalizeRange, parseHHmm } from "@/lib/time";
import { z } from "zod";

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  ok?: boolean;
};

const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

const emptyToNull = (v: string) => (v === "" ? null : v);

// FormData ممكن يرجّع null لو الحقل مش موجود، فنحوله لنص فاضي
const str = z.preprocess((v) => (v == null ? "" : v), z.string());

const addressField = str.pipe(
  z.string().trim().max(200, "العنوان طويل جدًا").transform(emptyToNull),
);

const mapsUrlField = str.pipe(
  z
    .string()
    .trim()
    .max(500, "الرابط طويل جدًا")
    .refine((v) => v === "" || /^https:\/\//.test(v), "الرابط لازم يبدأ بـ https://")
    .transform(emptyToNull),
);

// ── Field details ──────────────────────────────────────────────
export const fieldSchema = z
  .object({
    name: z.string().trim().min(2, "اسم الملعب قصير جدًا").max(60, "الاسم طويل جدًا"),
    type: z
      .string()
      .trim()
      .max(40, "النوع طويل جدًا")
      .optional()
      .transform((v) => v || null),
    minDurationMinutes: z.coerce.number().int().min(30, "30 دقيقة على الأقل").max(480),
    durationStepMinutes: z.coerce
      .number()
      .int()
      .refine((v) => [15, 30, 60].includes(v), "اختار 15 أو 30 أو 60 دقيقة"),
    pricePerHour: z.coerce
      .number({ message: "اكتب سعر الساعة" })
      .positive("السعر لازم يكون أكبر من صفر")
      .max(100000, "السعر كبير جدًا"),
    address: addressField,
    mapsUrl: mapsUrlField,
    isActive: checkbox,
  })
  .refine((d) => d.minDurationMinutes % d.durationStepMinutes === 0, {
    path: ["minDurationMinutes"],
    message: "الحد الأدنى لازم يكون من مضاعفات خطوة الحجز",
  });

export type FieldInput = z.infer<typeof fieldSchema>;

// ── Weekly working hours (one window per day in the UI) ────────
export type WeeklyRule = { dayOfWeek: number; opensAtMin: number; closesAtMin: number };

export function parseWeeklyHours(fd: FormData): { rules: WeeklyRule[] } | { error: string } {
  const rules: WeeklyRule[] = [];
  for (let d = 0; d < 7; d++) {
    if (fd.get(`day_${d}_enabled`) !== "on") continue;

    const open = parseHHmm(String(fd.get(`day_${d}_open`) ?? ""));
    const close = parseHHmm(String(fd.get(`day_${d}_close`) ?? ""));
    if (open === null || close === null) {
      return { error: `حدد وقت الفتح والإغلاق ليوم ${DAY_LABEL[d]}` };
    }
    if (open === close) {
      return { error: `وقت الفتح والإغلاق متطابقين يوم ${DAY_LABEL[d]}` };
    }
    const r = normalizeRange(open, close); // close <= open → closes after midnight
    rules.push({ dayOfWeek: d, opensAtMin: r.from, closesAtMin: r.to });
  }
  return { rules };
}