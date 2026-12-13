
import BookingActions from "@/components/dashboard/booking-actions";
import { payUi, sourceUi, statusUi } from "@/lib/data";
import { egp } from "@/lib/utils";

type Booking = {
  id: string;
  status: string;
  source: string;
  paymentStatus: string;
  totalPrice: unknown;
  paidAmount: unknown;
  startsAt: Date;
  endsAt: Date;
  field: {
    name: string;
  };
  customer: {
    name: string;
    phone: string;
  } | null;
};

type Props = {
  booking: Booking;
  timezone: string;
};

function Stat({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div>
      <p className="text-xs text-zinc-500">{label}</p>
      <p className={`mt-0.5 font-bold ${highlight ? "text-yellow-400" : "text-zinc-200"}`}>
        {value}
      </p>
    </div>
  );
}

export default function BookingCard({ booking: b, timezone }: Props) {
  const total = Number(b.totalPrice);
  const paid = Number(b.paidAmount);
  const remaining = Math.max(0, total - paid);

  const ui = statusUi[b.status] ?? statusUi.PENDING;

  const hasStarted = b.startsAt.getTime() < new Date().getTime();

  const timeFmt = (date: Date) =>
    date.toLocaleTimeString("ar-EG", {
      timeZone: timezone,
      hour: "numeric",
      minute: "2-digit",
    });

  return (
    <li className="space-y-4 rounded-2xl border border-white/10 bg-[#111b15] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-lg font-bold">
            {timeFmt(b.startsAt)} - {timeFmt(b.endsAt)}
            <span className="mr-2 text-sm font-medium text-zinc-400">
              • {b.field.name}
            </span>
          </p>

          <p className="mt-1 text-sm text-zinc-300">
            {b.customer?.name ?? "—"}
            {b.customer?.phone && (
              <span dir="ltr" className="mr-2 text-zinc-500">
                {b.customer.phone}
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-white/5 px-3 py-1 text-xs text-zinc-400">
            {sourceUi[b.source] ?? b.source}
          </span>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${ui.cls}`}>
            {ui.label}
          </span>
        </div>
      </div>

      <div className="grid gap-3 rounded-xl bg-[#080f0c] p-4 text-sm sm:grid-cols-4">
        <Stat label="الإجمالي" value={egp(total)} />
        <Stat label="المدفوع" value={egp(paid)} />
        <Stat label="المتبقي" value={egp(remaining)} highlight={remaining > 0} />
        <Stat label="حالة الدفع" value={payUi[b.paymentStatus] ?? b.paymentStatus} />
      </div>

      <BookingActions
        bookingId={b.id}
        status={b.status}
        remaining={remaining}
        paid={paid}
        hasStarted={hasStarted}
      />
    </li>
  );
}
