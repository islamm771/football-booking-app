
"use server";

import { TenantStatus } from "@/generated/prisma/client";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

const allowedTransitions: Record<string, TenantStatus[]> = {
  PENDING: ["ACTIVE"],
  ACTIVE: ["SUSPENDED"],
  SUSPENDED: ["ACTIVE"],
};

export async function updateTenantStatus(formData: FormData) {
  const user = await requireAdmin();

  const tenantId = String(formData.get("tenantId") ?? "");
  const nextStatus = String(formData.get("status") ?? "");

  if (!tenantId || !Object.values(TenantStatus).includes(nextStatus as TenantStatus)) {
    throw new Error("Invalid request");
  }

  await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, status: true },
    });

    if (!tenant) throw new Error("Tenant not found");

    const allowed = allowedTransitions[tenant.status];

    if (!allowed?.includes(nextStatus as TenantStatus)) {
      throw new Error("Invalid status transition");
    }

    const updated = await tx.tenant.updateMany({
      where: {
        id: tenantId,
        status: tenant.status,
      },
      data: {
        status: nextStatus as TenantStatus,
      },
    });

    if (updated.count !== 1) {
      throw new Error("Tenant status changed. Refresh and try again.");
    }

    await tx.auditLog.create({
      data: {
        tenantId,
        userId: user.id,
        entity: "Tenant",
        entityId: tenantId,
        action: "status_change",
        before: { status: tenant.status },
        after: { status: nextStatus },
      },
    });
  });

  revalidatePath("/admin/tenants");
  revalidatePath("/admin");
}
