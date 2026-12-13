
import "server-only";

import { TenantStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

type GetTenantsParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
};

const statuses = Object.values(TenantStatus);

export async function getAdminTenants({
  page = 1,
  limit = 10,
  search = "",
  status = "ALL",
}: GetTenantsParams = {}) {
  const currentPage = Math.max(1, page);
  const pageSize = Math.min(50, Math.max(1, limit));

  const validStatus = statuses.includes(status as TenantStatus)
    ? (status as TenantStatus)
    : undefined;

  const where = {
    ...(validStatus && { status: validStatus }),

    ...(search.trim() && {
      OR: [
        {
          name: {
            contains: search.trim(),
            mode: "insensitive" as const,
          },
        },
        {
          slug: {
            contains: search.trim(),
            mode: "insensitive" as const,
          },
        },
        {
          users: {
            some: {
              role: "OWNER" as const,
              OR: [
                {
                  name: {
                    contains: search.trim(),
                    mode: "insensitive" as const,
                  },
                },
                {
                  email: {
                    contains: search.trim(),
                    mode: "insensitive" as const,
                  },
                },
              ],
            },
          },
        },
      ],
    }),
  };

  const [tenants, total] = await Promise.all([
    prisma.tenant.findMany({
      where,
      include: {
        users: {
          where: { role: "OWNER" },
          select: {
            id: true,
            name: true,
            email: true,
          },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (currentPage - 1) * pageSize,
      take: pageSize,
    }),

    prisma.tenant.count({ where }),
  ]);

  return {
    tenants,
    pagination: {
      page: currentPage,
      limit: pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}
