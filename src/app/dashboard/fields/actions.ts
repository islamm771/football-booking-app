"use server";

import { writeAudit } from "@/lib/audit";
import { fieldSchema, parseWeeklyHours, type FormState } from "@/lib/fields/schemas";
import { prisma } from "@/lib/prisma";
import { requireOwner } from "@/lib/tenant";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/** Every mutation first proves the field belongs to the logged-in tenant. */
async function ownedField(tenantId: string, fieldId: string) {
  return prisma.field.findFirst({
    where: { id: fieldId, tenantId },
    select: { id: true },
  });
}

// ── Create ─────────────────────────────────────────────────────
export async function createField(_prev: FormState, formData: FormData): Promise<FormState> {
  const { tenantId, userId } = await requireOwner();

  const parsed = fieldSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  const d = parsed.data;

  const field = await prisma.$transaction(async (tx) => {
    const created = await tx.field.create({
      data: {
        tenantId,
        name: d.name,
        type: d.type,
        minDurationMinutes: d.minDurationMinutes,
        durationStepMinutes: d.durationStepMinutes,
        pricePerHour: d.pricePerHour.toFixed(2),
        isActive: d.isActive,
      },
    });
    await writeAudit(tx, {
      tenantId,
      userId,
      entity: "Field",
      entityId: created.id,
      action: "create",
      after: { name: d.name, type: d.type, pricePerHour: d.pricePerHour, mapsUrl: d.mapsUrl || null, address: d.address || null },
    });
    return created;
  });

  revalidatePath("/dashboard/fields");
  redirect(`/dashboard/fields/${field.id}`); // outside try/catch on purpose
}

// ── Update details ─────────────────────────────────────────────
export async function updateField(
  fieldId: string,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const { tenantId, userId } = await requireOwner();

  const parsed = fieldSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  const d = parsed.data;

  const existing = await prisma.field.findFirst({ where: { id: fieldId, tenantId } });
  if (!existing) return { error: "الملعب غير موجود" };

  await prisma.$transaction(async (tx) => {
    await tx.field.update({
      where: { id: fieldId },
      data: {
        name: d.name,
        type: d.type,
        minDurationMinutes: d.minDurationMinutes,
        durationStepMinutes: d.durationStepMinutes,
        pricePerHour: d.pricePerHour.toFixed(2),
        isActive: d.isActive,
        mapsUrl: d.mapsUrl || null,
        address: d.address || null,
      },
    });
    await writeAudit(tx, {
      tenantId,
      userId,
      entity: "Field",
      entityId: fieldId,
      action: "update",
      before: {
        name: existing.name,
        type: existing.type,
        minDurationMinutes: existing.minDurationMinutes,
        durationStepMinutes: existing.durationStepMinutes,
        pricePerHour: existing.pricePerHour?.toString() ?? null,
        isActive: existing.isActive,
        mapsUrl: existing.mapsUrl || null,
        address: existing.address || null,
      },
      after: {
        name: d.name,
        type: d.type,
        minDurationMinutes: d.minDurationMinutes,
        durationStepMinutes: d.durationStepMinutes,
        pricePerHour: d.pricePerHour,
        isActive: d.isActive,
        mapsUrl: d.mapsUrl || null,
        address: d.address || null,
      },
    });
  });

  revalidatePath("/dashboard/fields");
  revalidatePath(`/dashboard/fields/${fieldId}`);
  return { ok: true };
}

// ── Weekly working hours (replace all) ─────────────────────────
export async function saveWeeklyHours(
  fieldId: string,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const { tenantId, userId } = await requireOwner();
  if (!(await ownedField(tenantId, fieldId))) return { error: "الملعب غير موجود" };

  const parsed = parseWeeklyHours(formData);
  if ("error" in parsed) return { error: parsed.error };

  await prisma.$transaction(async (tx) => {
    await tx.availabilityRule.deleteMany({ where: { fieldId, tenantId } });
    if (parsed.rules.length > 0) {
      await tx.availabilityRule.createMany({
        data: parsed.rules.map((r) => ({ tenantId, fieldId, ...r })),
      });
    }
    await writeAudit(tx, {
      tenantId,
      userId,
      entity: "Field",
      entityId: fieldId,
      action: "update_hours",
      after: parsed.rules,
    });
  });

  revalidatePath(`/dashboard/fields/${fieldId}`);
  revalidatePath("/dashboard/fields");
  return { ok: true };
}
