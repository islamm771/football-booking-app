
import AdminFilters from "@/components/admin/admin-filters";
import DataPagination from "@/components/admin/data-pagination";
import DataTable from "@/components/admin/data-table";
import { getAdminBookings } from "@/lib/admin/admin-bookings";
import Link from "next/link";

type BookingsPageProps = {
  searchParams: Promise<{
    page?: string;
    search?: string;
    status?: string;
    source?: string;
    paymentStatus?: string;
  }>;
};

const statusStyles: Record<string, string> = {
  PENDING: "bg-yellow-500/10 text-yellow-400",
  CONFIRMED: "bg-green-500/10 text-green-400",
  CANCELLED: "bg-red-500/10 text-red-400",
  COMPLETED: "bg-blue-500/10 text-blue-400",
  NO_SHOW: "bg-zinc-500/10 text-zinc-400",
};

const paymentStyles: Record<string, string> = {
  UNPAID: "bg-red-500/10 text-red-400",
  PARTIAL: "bg-yellow-500/10 text-yellow-400",
  PAID: "bg-green-500/10 text-green-400",
  REFUNDED: "bg-purple-500/10 text-purple-400",
};

const sourceLabels: Record<string, string> = {
  ONLINE: "Online",
  MANUAL: "Manual",
  RECURRING: "Recurring",
  BLOCK: "Blocked",
};

export default async function BookingsPage({
  searchParams,
}: BookingsPageProps) {
  const params = await searchParams;

  const page = Math.max(1, Number(params.page) || 1);
  const search = params.search?.trim() ?? "";
  const status = params.status ?? "ALL";
  const source = params.source ?? "ALL";
  const paymentStatus = params.paymentStatus ?? "ALL";

  const { bookings, pagination } = await getAdminBookings({
    page,
    limit: 10,
    search,
    status,
    source,
    paymentStatus,
  });

  function getPageUrl(pageNumber: number) {
    const query = new URLSearchParams();

    if (search) query.set("search", search);
    if (status !== "ALL") query.set("status", status);
    if (source !== "ALL") query.set("source", source);
    if (paymentStatus !== "ALL") {
      query.set("paymentStatus", paymentStatus);
    }

    query.set("page", String(pageNumber));

    return `/admin/bookings?${query.toString()}`;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Bookings</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Manage all bookings across your platform.
        </p>
      </div>

      <AdminFilters
        action="/admin/bookings"
        search={search}
        searchPlaceholder="Search by customer, phone, field or tenant..."
      >
        <select
          name="status"
          defaultValue={status}
          className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="COMPLETED">Completed</option>
          <option value="NO_SHOW">No Show</option>
        </select>

        <select
          name="source"
          defaultValue={source}
          className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm outline-none"
        >
          <option value="ALL">All Sources</option>
          <option value="ONLINE">Online</option>
          <option value="MANUAL">Manual</option>
          <option value="RECURRING">Recurring</option>
          <option value="BLOCK">Blocked</option>
        </select>

        <select
          name="paymentStatus"
          defaultValue={paymentStatus}
          className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm outline-none"
        >
          <option value="ALL">All Payments</option>
          <option value="UNPAID">Unpaid</option>
          <option value="PARTIAL">Partial</option>
          <option value="PAID">Paid</option>
          <option value="REFUNDED">Refunded</option>
        </select>
      </AdminFilters>

      <DataTable
        headers={[
          "#",
          "Customer",
          "Tenant",
          "Field",
          "Date",
          "Time",
          "Total",
          "Paid",
          "Booking Status",
          "Payment",
          "Source",
          "Action",
        ]}
        empty={bookings.length === 0}
        emptyMessage="No bookings found"
      >
        {bookings.map((booking, index) => (
          <tr key={booking.id} className="hover:bg-zinc-800/40">
            <td className="px-5 py-4 text-zinc-500">
              {(pagination.page - 1) * pagination.limit + index + 1}
            </td>

            <td className="px-5 py-4">
              <p className="font-medium text-white">
                {booking.customer?.name ?? "—"}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {booking.customer?.phone ?? "—"}
              </p>
            </td>

            <td className="px-5 py-4">
              {booking.tenant.name}
            </td>

            <td className="px-5 py-4">
              {booking.field.name}
            </td>

            <td className="px-5 py-4 text-zinc-400">
              {booking.startsAt.toLocaleDateString("en-GB", {
                timeZone: "Africa/Cairo",
              })}
            </td>

            <td className="whitespace-nowrap px-5 py-4 text-zinc-400">
              {booking.startsAt.toLocaleTimeString("en-GB", {
                timeZone: "Africa/Cairo",
                hour: "2-digit",
                minute: "2-digit",
              })}
              {" - "}
              {booking.endsAt.toLocaleTimeString("en-GB", {
                timeZone: "Africa/Cairo",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </td>

            <td className="whitespace-nowrap px-5 py-4">
              {Number(booking.totalPrice).toFixed(2)} EGP
            </td>

            <td className="whitespace-nowrap px-5 py-4 text-green-400">
              {Number(booking.paidAmount).toFixed(2)} EGP
            </td>

            <td className="px-5 py-4">
              <span
                className={`rounded-md px-2 py-1 text-xs ${statusStyles[booking.status] ?? ""
                  }`}
              >
                {booking.status}
              </span>
            </td>

            <td className="px-5 py-4">
              <span
                className={`rounded-md px-2 py-1 text-xs ${paymentStyles[booking.paymentStatus] ?? ""
                  }`}
              >
                {booking.paymentStatus}
              </span>
            </td>

            <td className="px-5 py-4 text-zinc-400">
              {sourceLabels[booking.source] ?? booking.source}
            </td>
            <td className="px-5 py-4 text-zinc-400">
              <Link
                href={`/admin/bookings/${booking.id}`}
                className="rounded-lg bg-blue-500/10 px-3 py-2 text-xs text-blue-400 hover:bg-blue-500/20"
              >
                View Details
              </Link>
            </td>
          </tr>
        ))}
      </DataTable>

      <DataPagination
        page={page}
        total={pagination.total}
        totalPages={pagination.totalPages}
        getPageUrl={getPageUrl}
        itemName="bookings"
      />
    </div>
  );
}
