
import { Button } from "@/components/admin/button";
import DataTable from "@/components/admin/data-table";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { updateTenantStatus } from "../actions";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function TenantDetailsPage({ params }: Props) {
  await requireAdmin();
  const { id } = await params;

  const tenant = await prisma.tenant.findUnique({
    where: { id },
    include: {
      users: {
        where: { role: "OWNER" },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          isActive: true,
          createdAt: true,
        },
        take: 1,
      },

      fields: {
        select: {
          id: true,
          name: true,
          type: true,
          isActive: true,
          minDurationMinutes: true,
          _count: {
            select: { bookings: true },
          },
        },
        orderBy: { createdAt: "desc" },
      },

      bookings: {
        select: {
          id: true,
          startsAt: true,
          endsAt: true,
          status: true,
          paymentStatus: true,
          totalPrice: true,
          field: {
            select: { name: true },
          },
          customer: {
            select: { name: true },
          },
        },
        orderBy: { startsAt: "desc" },
        take: 10,
      },

      _count: {
        select: {
          users: true,
          fields: true,
          bookings: true,
        },
      },
    },
  });

  if (!tenant) notFound();

  const owner = tenant.users[0];

  const statusStyles = {
    PENDING: "bg-yellow-500/10 text-yellow-400",
    ACTIVE: "bg-green-500/10 text-green-400",
    SUSPENDED: "bg-red-500/10 text-red-400",
  };

  return (
    <div className="space-y-8">
      {/* Tenant Info */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">{tenant.name}</h1>
            <p className="mt-1 text-sm text-zinc-400">
              {tenant.slug}
            </p>
          </div>

          <span
            className={`rounded-full px-4 py-2 text-sm ${statusStyles[tenant.status]
              }`}
          >
            {tenant.status}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 mt-4">
          {tenant.status === "PENDING" && (
            <form action={updateTenantStatus}>
              <input type="hidden" name="tenantId" value={tenant.id} />
              <input type="hidden" name="status" value="ACTIVE" />

              <Button type="submit" variant="success">
                Approve
              </Button>
            </form>
          )}

          {tenant.status === "ACTIVE" && (
            <form action={updateTenantStatus}>
              <input type="hidden" name="tenantId" value={tenant.id} />
              <input type="hidden" name="status" value="SUSPENDED" />

              <Button type="submit" variant="danger">
                Suspend
              </Button>
            </form>
          )}

          {tenant.status === "SUSPENDED" && (
            <form action={updateTenantStatus}>
              <input type="hidden" name="tenantId" value={tenant.id} />
              <input type="hidden" name="status" value="ACTIVE" />

              <Button type="submit" variant="success">
                Activate
              </Button>
            </form>
          )}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["Phone", tenant.phone],
            ["City", tenant.city],
            ["Address", tenant.address],
            ["Timezone", tenant.timezone],
            ["Currency", tenant.currency],
            [
              "Registered",
              tenant.createdAt.toLocaleDateString("en-GB"),
            ],
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-xl border border-zinc-800 bg-zinc-900 p-4"
            >
              <p className="text-sm text-zinc-500">{label}</p>
              <p className="mt-2 font-medium">{value || "-"}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Statistics */}
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["Users", tenant._count.users],
          ["Fields", tenant._count.fields],
          ["Bookings", tenant._count.bookings],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-zinc-800 bg-zinc-900 p-5"
          >
            <p className="text-sm text-zinc-400">{label}</p>
            <p className="mt-2 text-3xl font-bold">{value}</p>
          </div>
        ))}
      </section>

      {/* Owner */}
      <section>
        <h2 className="mb-4 text-lg font-semibold">Owner Information</h2>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          {owner ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm text-zinc-500">Name</p>
                <p className="mt-1">{owner.name}</p>
              </div>

              <div>
                <p className="text-sm text-zinc-500">Email</p>
                <p className="mt-1">{owner.email}</p>
              </div>

              <div>
                <p className="text-sm text-zinc-500">Phone</p>
                <p className="mt-1">{owner.phone || "-"}</p>
              </div>

              <div>
                <p className="text-sm text-zinc-500">Account</p>
                <p className="mt-1">
                  {owner.isActive ? "Active" : "Inactive"}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-zinc-500">No owner found.</p>
          )}
        </div>
      </section>

      {/* Fields */}
      <section>
        <h2 className="mb-4 text-lg font-semibold">
          Fields ({tenant.fields.length})
        </h2>

        <DataTable
          headers={[
            "Name",
            "Type",
            "Duration",
            "Bookings",
            "Status",
          ]}
          empty={tenant.fields.length === 0}
          emptyMessage="No fields found"
        >
          {tenant.fields.map((field) => (
            <tr key={field.id}>
              <td className="p-4">{field.name}</td>
              <td className="p-4">{field.type || "-"}</td>
              <td className="p-4">
                {field.minDurationMinutes} min
              </td>
              <td className="p-4">{field._count.bookings}</td>
              <td className="p-4">
                {field.isActive ? (
                  <span className="text-green-400">Active</span>
                ) : (
                  <span className="text-red-400">Inactive</span>
                )}
              </td>
            </tr>
          ))}
        </DataTable>
      </section>

      {/* Recent Bookings */}
      <section>
        <h2 className="mb-4 text-lg font-semibold">
          Recent Bookings
        </h2>

        <DataTable
          headers={[
            "Field",
            "Customer",
            "Date",
            "Status",
            "Payment",
            "Price",
          ]}
          empty={tenant.bookings.length === 0}
          emptyMessage="No bookings found"
        >
          {tenant.bookings.map((booking) => (
            <tr key={booking.id}>
              <td className="p-4">{booking.field.name}</td>
              <td className="p-4">
                {booking.customer?.name || "-"}
              </td>
              <td className="p-4">
                {booking.startsAt.toLocaleString("en-GB")}
              </td>
              <td className="p-4">{booking.status}</td>
              <td className="p-4">{booking.paymentStatus}</td>
              <td className="p-4">
                {booking.totalPrice.toString()} {tenant.currency}
              </td>
            </tr>
          ))}
        </DataTable>
      </section>
    </div>
  );
}
