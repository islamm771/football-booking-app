import "server-only";

import { prisma } from "@/lib/prisma";

/** All fields of a tenant + counts used for the "ready to book" badge. */
export async function listFields(tenantId: string) {
  return prisma.field.findMany({
    where: { tenantId },
    orderBy: { createdAt: "asc" },
    include: {
      _count: { select: { availabilityRules: true } },
    },
  });
}

/** One field of the tenant (null if it belongs to another tenant or doesn't exist). */
export async function getField(tenantId: string, id: string) {
  return prisma.field.findFirst({
    where: { id, tenantId },
    include: {
      availabilityRules: { orderBy: [{ dayOfWeek: "asc" }, { opensAtMin: "asc" }] },
    },
  });
}


export async function getFieldById(id: string) { 
  return await prisma.field.findFirst({
    where: {
      id,
      isActive: true,
      tenant: {
        is: {
          status: "ACTIVE",
        },
      },
    },
    select: {
      id: true,
      name: true,
      type: true,
      attributes: true,
      minDurationMinutes: true,
      durationStepMinutes: true,
      tenant: {
        select: {
          name: true,
          city: true,
          address: true,
          phone: true,
        },
      },
      availabilityRules: {
        orderBy: {
          dayOfWeek: "asc",
        },
      },
      address: true,
      mapsUrl: true,
    },
  });
}