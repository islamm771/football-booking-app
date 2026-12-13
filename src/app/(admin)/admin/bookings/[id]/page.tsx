
import DataTable from "@/components/admin/data-table";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";

type Props = {
  params: Promise<{ id: string }>;
};

const statusStyles: Record<string, string> = {
  PENDING: "bg-yellow-500/10 text-yellow-400",
  CONFIRMED: "bg-green-500/10 text-green-400",
  COMPLETED: "bg-blue-500/10 text-blue-400",
  CANCELLED: "bg-red-500/10 text-red-400",
  NO_SHOW: "bg-zinc-500/10 text-zinc-400",
  UNPAID: "bg-red-500/10 text-red-400",
  PARTIAL: "bg-yellow-500/10 text-yellow-400",
  PAID: "bg-green-500/10 text-green-400",
  REFUNDED: "bg-purple-500/10 text-purple-400",
  SUCCEEDED: "bg-green-500/10 text-green-400",
  FAILED: "bg-red-500/10 text-red-400",
};

const statusLabels: Record<string, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
  NO_SHOW: "No Show",
  UNPAID: "Unpaid",
  PARTIAL: "Partially Paid",
  PAID: "Paid",
  REFUNDED: "Refunded",
  ONLINE: "Online",
  MANUAL: "Manual",
  RECURRING: "Recurring",
  BLOCK: "Blocked",
  CASH: "Cash",
  VODAFONE_CASH: "Vodafone Cash",
  ORANGE_CASH: "Orange Cash",
  SUCCEEDED: "Succeeded",
  FAILED: "Failed",
};

function StatusBadge({ value }: { value: string }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs ${statusStyles[value] || "bg-zinc-500/10 text-zinc-400"
        }`}
    >
      {statusLabels[value] || value}
    </span>
  );
}

function InfoCard({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
      <p className="text-sm text-zinc-500">{label}</p>
      <div className="mt-2 font-medium text-zinc-100">
        {value || "-"}
      </div>
    </div>
  );
}

function formatMoney(value: number | string, currency: string) {
  return `${Number(value).toLocaleString("en-US")} ${currency}`;
}

function formatDate(date: Date, timezone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    dateStyle: "medium",
  }).format(date);
}

function formatDateTime(date: Date, timezone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatTime(date: Date, timezone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export default async function AdminBookingDetailsPage({
  params,
}: Props) {
  await requireAdmin();

  const { id } = await params;

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      tenant: {
        select: {
          id: true,
          name: true,
          phone: true,
          address: true,
          city: true,
          timezone: true,
          currency: true,
        },
      },
      field: {
        select: {
          id: true,
          name: true,
          type: true,
        },
      },
      customer: {
        select: {
          id: true,
          name: true,
          phone: true,
          notes: true,
        },
      },
      createdBy: {
        select: { name: true, email: true },
      },
      cancelledBy: {
        select: { name: true, email: true },
      },
      recurringBooking: true,
      payments: {
        include: {
          receivedBy: {
            select: { name: true },
          },
        },
        orderBy: { paidAt: "desc" },
      },
    },
  });

  if (!booking) notFound();

  const timezone = booking.tenant.timezone || "Africa/Cairo";
  const currency = booking.tenant.currency || "EGP";

  const duration = Math.round(
    (booking.endsAt.getTime() - booking.startsAt.getTime()) / 60000,
  );

  const durationHours = Math.floor(duration / 60);
  const durationMinutes = duration % 60;

  const durationLabel = [
    durationHours > 0 ? `${durationHours}h` : null,
    durationMinutes > 0 ? `${durationMinutes}m` : null,
  ]
    .filter(Boolean)
    .join(" ") || "0m";

  const remaining =
    Number(booking.totalPrice) - Number(booking.paidAmount);

  return (
    <div className="space-y-8">
      {/* Header */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">
              Booking Details
            </h1>

            <p className="mt-1 text-sm text-zinc-400">
              Booking ID: {booking.id}
            </p>
          </div>

          <StatusBadge value={booking.status} />
        </div>
      </section>

      {/* Booking Information */}
      <section>
        <h2 className="mb-4 text-lg font-semibold">
          Booking Information
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <InfoCard
            label="Booking Status"
            value={<StatusBadge value={booking.status} />}
          />

          <InfoCard
            label="Booking Source"
            value={statusLabels[booking.source] || booking.source}
          />

          <InfoCard
            label="Payment Status"
            value={<StatusBadge value={booking.paymentStatus} />}
          />

          <InfoCard
            label="Booking Date"
            value={formatDate(booking.startsAt, timezone)}
          />

          <InfoCard
            label="Start Time"
            value={formatTime(booking.startsAt, timezone)}
          />

          <InfoCard
            label="End Time"
            value={formatTime(booking.endsAt, timezone)}
          />

          <InfoCard label="Duration" value={durationLabel} />

          <InfoCard
            label="Created At"
            value={formatDateTime(booking.createdAt, timezone)}
          />

          <InfoCard
            label="Created By"
            value={booking.createdBy?.name}
          />
        </div>

        {booking.notes && (
          <div className="mt-4">
            <InfoCard label="Booking Notes" value={booking.notes} />
          </div>
        )}
      </section>

      {/* Customer */}
      <section>
        <h2 className="mb-4 text-lg font-semibold">
          Customer Information
        </h2>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          {booking.customer ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <p className="text-sm text-zinc-500">Name</p>
                <p className="mt-1 font-medium">
                  {booking.customer.name}
                </p>
              </div>

              <div>
                <p className="text-sm text-zinc-500">Phone</p>
                <p className="mt-1 font-medium">
                  {booking.customer.phone}
                </p>
              </div>

              <div>
                <p className="text-sm text-zinc-500">Notes</p>
                <p className="mt-1 font-medium">
                  {booking.customer.notes || "-"}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-zinc-500">
              No customer linked to this booking.
            </p>
          )}
        </div>
      </section>

      {/* Field and Tenant */}
      <section>
        <h2 className="mb-4 text-lg font-semibold">
          Field & Owner Information
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <InfoCard label="Field Name" value={booking.field.name} />

          <InfoCard label="Field Type" value={booking.field.type} />

          <InfoCard label="Owner Name" value={booking.tenant.name} />

          <InfoCard label="Owner Phone" value={booking.tenant.phone} />

          <InfoCard label="Address" value={booking.tenant.address} />

          <InfoCard label="City" value={booking.tenant.city} />

          <InfoCard label="Timezone" value={timezone} />

          <InfoCard label="Currency" value={currency} />
        </div>
      </section>

      {/* Financial Summary */}
      <section>
        <h2 className="mb-4 text-lg font-semibold">
          Payment Summary
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <p className="text-sm text-zinc-400">
              Total Booking Price
            </p>

            <p className="mt-2 text-2xl font-bold">
              {formatMoney(booking.totalPrice.toString(), currency)}
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <p className="text-sm text-zinc-400">
              Amount Paid
            </p>

            <p className="mt-2 text-2xl font-bold text-green-400">
              {formatMoney(booking.paidAmount.toString(), currency)}
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <p className="text-sm text-zinc-400">
              Remaining Balance
            </p>

            <p className="mt-2 text-2xl font-bold text-yellow-400">
              {formatMoney(remaining, currency)}
            </p>
          </div>
        </div>
      </section>

      {/* Payment History */}
      <section>
        <h2 className="mb-4 text-lg font-semibold">
          Payment History ({booking.payments.length})
        </h2>

        <DataTable
          headers={[
            "Type",
            "Payment Method",
            "Amount",
            "Status",
            "Payment Date",
            "Received By",
            "Notes",
          ]}
          empty={booking.payments.length === 0}
          emptyMessage="No payment records found"
        >
          {booking.payments.map((payment) => (
            <tr key={payment.id}>
              <td className="p-4">
                {payment.kind === "REFUND" ? "Refund" : "Payment"}
              </td>

              <td className="p-4">
                {statusLabels[payment.method] || payment.method}
              </td>

              <td className="p-4 font-medium">
                {formatMoney(payment.amount.toString(), currency)}
              </td>

              <td className="p-4">
                <StatusBadge value={payment.status} />
              </td>

              <td className="p-4">
                {payment.paidAt
                  ? formatDateTime(payment.paidAt, timezone)
                  : "-"}
              </td>

              <td className="p-4">
                {payment.receivedBy?.name || "-"}
              </td>

              <td className="p-4">
                {payment.note || "-"}
              </td>
            </tr>
          ))}
        </DataTable>
      </section>

      {/* Cancellation Details */}
      {booking.status === "CANCELLED" && (
        <section>
          <h2 className="mb-4 text-lg font-semibold text-red-400">
            Cancellation Details
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <InfoCard
              label="Cancellation Reason"
              value={booking.cancelReason}
            />

            <InfoCard
              label="Cancelled At"
              value={
                booking.cancelledAt
                  ? formatDateTime(booking.cancelledAt, timezone)
                  : "-"
              }
            />

            <InfoCard
              label="Cancelled By"
              value={booking.cancelledBy?.name}
            />
          </div>
        </section>
      )}
    </div>
  );
}
