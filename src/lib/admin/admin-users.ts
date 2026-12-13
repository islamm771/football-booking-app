
import "server-only";

import { UserRole } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

type GetUsersParams = {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
};

const roles = Object.values(UserRole);

export async function getAdminUsers({
  page = 1,
  limit = 10,
  search = "",
  role = "ALL",
}: GetUsersParams = {}) {
  const currentPage = Math.max(1, page);
  const pageSize = Math.min(50, Math.max(1, limit));

  const validRole = roles.includes(role as UserRole)
    ? (role as UserRole)
    : undefined;

  const where = {
    ...(validRole && { role: validRole }),

    ...(search.trim() && {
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
        {
          tenant: {
            name: {
              contains: search.trim(),
              mode: "insensitive" as const,
            },
          },
        },
      ],
    }),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      skip: (currentPage - 1) * pageSize,
      take: pageSize,
    }),

    prisma.user.count({ where }),
  ]);

  return {
    users,
    pagination: {
      page: currentPage,
      limit: pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}
