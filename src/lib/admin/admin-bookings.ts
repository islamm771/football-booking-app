
import {
    BookingSource,
    BookingStatus,
    PaymentStatus,
    Prisma,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

type GetAdminBookingsParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  source?: string;
  paymentStatus?: string;
};

export async function getAdminBookings({
  page = 1,
  limit = 10,
  search = "",
  status = "ALL",
  source = "ALL",
  paymentStatus = "ALL",
}: GetAdminBookingsParams) {
  const where: Prisma.BookingWhereInput = {
    ...(status !== "ALL" &&
      Object.values(BookingStatus).includes(status as BookingStatus) && {
        status: status as BookingStatus,
      }),

    ...(source !== "ALL" &&
      Object.values(BookingSource).includes(source as BookingSource) && {
        source: source as BookingSource,
      }),

    ...(paymentStatus !== "ALL" &&
      Object.values(PaymentStatus).includes(paymentStatus as PaymentStatus) && {
        paymentStatus: paymentStatus as PaymentStatus,
      }),

    ...(search && {
      OR: [
        { id: { contains: search, mode: "insensitive" } },
        { field: { name: { contains: search, mode: "insensitive" } } },
        { tenant: { name: { contains: search, mode: "insensitive" } } },
        { customer: { name: { contains: search, mode: "insensitive" } } },
        { customer: { phone: { contains: search } } },
      ],
    }),
  };

  const [bookings, total] = await prisma.$transaction([
    prisma.booking.findMany({
      where,
      include: {
        tenant: {
          select: { id: true, name: true },
        },
        field: {
          select: { id: true, name: true },
        },
        customer: {
          select: { id: true, name: true, phone: true },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),

    prisma.booking.count({ where }),
  ]);

  return {
    bookings,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}
