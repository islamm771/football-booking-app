import { isRefundMethod, REFUND_METHOD_LABELS } from "@/lib/payments/methods";

/**
 * بيحوّل حالة الحجز (والفلوس) لنص بسيط يفهمه العميل في صفحة «حالة حجزك».
 * pure (من غير DB) علشان يتجرب بسهولة.
 */
export type StatusTone = "wait" | "ok" | "bad" | "warn";

export type StatusView = {
  tone: StatusTone;
  title: string;
  lines: string[];
  /** سطور الفلوس (الإلغاء / المتبقي) */
  money: string[];
  /** آخر وقت لمراجعة التحويل (لو الحجز مستني) */
  deadline: Date | null;
};

export type StatusInput = {
  status: string;
  holdExpiresAt: Date | null;
  totalPrice: number;
  paidAmount: number;
  cancelReason: string | null;
  refundResolved: boolean;
  payments: {
    kind: string;
    status: string;
    amount: number;
    method: string;
  }[];
};

const egp = (n: number) => `${n.toLocaleString("ar-EG")} جنيه`;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function bookingStatusView(b: StatusInput, now: Date = new Date()): StatusView {
  const view: StatusView = { tone: "wait", title: "", lines: [], money: [], deadline: null };

  switch (b.status) {
    case "CONFIRMED": {
      view.tone = "ok";
      view.title = "حجزك متأكد ✅";
      view.lines.push("الميعاد محجوز لك. نشوفك في الملعب.");
      const remaining = Math.max(0, b.totalPrice - b.paidAmount);
      view.money.push(
        remaining > 0
          ? `المتبقي ${egp(remaining)} بتدفعه في الملعب.`
          : "الحجز مدفوع بالكامل.",
      );
      return view;
    }

    case "COMPLETED": {
      view.tone = "ok";
      view.title = "الحجز اتنفّذ";
      view.lines.push("شكرًا لاختيارك الملعب.");
      const due = Math.max(0, b.totalPrice - b.paidAmount);
      if (due > 0) view.money.push(`لسه مستحق للملعب ${egp(due)}.`);
      return view;
    }

    case "NO_SHOW": {
      view.tone = "bad";
      view.title = "اتسجّل عدم حضور";
      view.lines.push("اتسجّل إن الحجز ده ما حضرش في ميعاده.");
      const due = Math.max(0, b.totalPrice - b.paidAmount);
      if (due > 0) view.money.push(`المتبقي ${egp(due)} مستحق للملعب. تواصل معاه لتسويته.`);
      return view;
    }

    case "CANCELLED": {
      view.tone = "bad";
      view.title = "الحجز اتلغى";
      if (b.cancelReason) view.lines.push(`السبب: ${b.cancelReason}`);

      const refunds = b.payments.filter((p) => p.kind === "REFUND" && p.status === "SUCCEEDED");
      const refunded = sum(refunds.map((p) => p.amount));
      const methods = [
        ...new Set(
          refunds.map((p) => (isRefundMethod(p.method) ? REFUND_METHOD_LABELS[p.method] : p.method)),
        ),
      ];
      const unconfirmed = sum(
        b.payments
          .filter(
            (p) =>
              p.kind === "PAYMENT" &&
              p.method !== "CASH" &&
              (p.status === "PENDING" || p.status === "FAILED"),
          )
          .map((p) => p.amount),
      );

      if (refunded > 0) view.money.push(`اتردّ لك ${egp(refunded)} عن طريق ${methods.join(" و")}.`);
      if (b.paidAmount > 0) {
        view.money.push(
          b.refundResolved
            ? `الملعب احتفظ بـ ${egp(b.paidAmount)} من المقدم.`
            : `لسه عند الملعب ${egp(b.paidAmount)} من مقدمك. كلّم الملعب بخصوص استرداده.`,
        );
      }
      if (unconfirmed > 0) {
        view.money.push(
          refunded > 0 || b.paidAmount > 0
            ? `وفيه تحويل تاني (${egp(unconfirmed)}) ماتأكدش عند الملعب. كلّم الملعب بخصوصه.`
            : `تحويلك (${egp(unconfirmed)}) ماتأكدش عند الملعب. لو فلوسك اتخصمت فعلًا، كلّم الملعب علشان يرجّعها لك.`,
        );
      }
      return view;
    }

    default: {
      // PENDING
      const expired = !!b.holdExpiresAt && b.holdExpiresAt.getTime() < now.getTime();
      if (expired) {
        view.tone = "warn";
        view.title = "عدّت مهلة المراجعة";
        view.lines.push(
          "تحويلك لسه ما اتراجعش.",
          "كلّم الملعب علشان يأكّد حجزك أو يرجّع لك مقدمك.",
        );
        return view;
      }
      view.tone = "wait";
      view.title = "حجزك مستني مراجعة التحويل";
      view.lines.push(
        "صاحب الملعب بيراجع تحويلك. الميعاد محجوز لك لحد ما المهلة تخلص.",
        "لو المهلة عدّت من غير مراجعة، الحجز بيتلغي وتتواصل مع الملعب لاسترجاع المقدم.",
      );
      view.deadline = b.holdExpiresAt;
      return view;
    }
  }
}

/** "01012345678" → "201012345678" (لرابط واتساب). null لو الرقم مش مصري واضح. */
export function toWhatsAppNumber(phone: string | null | undefined): string | null {
  const d = (phone ?? "").replace(/\D/g, "");
  if (/^01[0125]\d{8}$/.test(d)) return "2" + d; // 0101... → 20101...
  if (/^201[0125]\d{8}$/.test(d)) return d;
  return null;
}

// ───────────────────────── تفاصيل الحجز للعميل ─────────────────────────

/** رقم الحجز القصير (نفس اللي بيظهر للعميل بعد الحجز). */
export const bookingCode = (id: string) => id.slice(-8).toUpperCase();

/** 01272753203 → 0127•••••203 */
export function maskPhone(phone: string | null | undefined): string | null {
  const d = (phone ?? "").replace(/\s/g, "");
  if (d.length < 8) return d || null;
  return `${d.slice(0, 4)}${"•".repeat(d.length - 7)}${d.slice(-3)}`;
}

/** رقم العملية: آخر 4 بس. */
export function maskRef(ref: string | null | undefined): string | null {
  const r = (ref ?? "").trim();
  if (!r) return null;
  return r.length <= 4 ? r : `••••${r.slice(-4)}`;
}

const METHOD_LABEL: Record<string, string> = {
  CASH: "كاش في الملعب",
  ONLINE: "أونلاين",
  INSTAPAY: "إنستا باي",
  VODAFONE_CASH: "فودافون كاش",
  ORANGE_CASH: "أورانج كاش",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  UNPAID: "غير مدفوع",
  PARTIAL: "مدفوع جزئيًا",
  PAID: "مدفوع بالكامل",
  REFUNDED: "اتردّ",
};

export const SOURCE_LABEL: Record<string, string> = {
  ONLINE: "أونلاين",
  MANUAL: "اتسجّل من الملعب",
  RECURRING: "حجز ثابت أسبوعي",
};

/** 120 → "ساعتين" · 90 → "ساعة ونصف" · 45 → "45 دقيقة" */
export function formatDurationAr(min: number): string {
  const h = Math.floor(min / 60);
  const rem = min % 60;
  if (h === 0) return rem === 30 ? "نصف ساعة" : `${rem} دقيقة`;
  const hours = h === 1 ? "ساعة" : h === 2 ? "ساعتين" : h <= 10 ? `${h} ساعات` : `${h} ساعة`;
  if (rem === 0) return hours;
  if (rem === 30) return `${hours} ونصف`;
  return `${hours} و${rem} دقيقة`;
}

export type PaymentRow = {
  title: string;
  amount: number;
  status: string;
  tone: "ok" | "wait" | "bad";
  ref: string | null;
  from: string | null;
  at: Date;
};

export type PaymentInput = {
  kind: string;
  status: string;
  method: string;
  amount: number;
  paidAt: Date;
  note: string | null;
  gatewayRef: string | null;
  senderRef: string | null;
  senderPhone: string | null;
};

/** سجل دفعات الحجز زي ما العميل يفهمه (بالترتيب الزمني). */
export function paymentRows(payments: PaymentInput[]): PaymentRow[] {
  const rows: PaymentRow[] = [];

  for (const p of [...payments].sort((a, b) => a.paidAt.getTime() - b.paidAt.getTime())) {
    const method = METHOD_LABEL[p.method] ?? p.method;
    const base = {
      amount: p.amount,
      ref: maskRef(p.gatewayRef ?? p.senderRef),
      from: p.method === "CASH" ? null : maskPhone(p.senderPhone),
      at: p.paidAt,
    };

    if (p.kind === "REFUND") {
      if (p.status === "SUCCEEDED") {
        rows.push({ ...base, title: `استرداد بـ ${method}`, status: "اتردّ لك", tone: "ok" });
      }
      continue;
    }

    if (p.status === "SUCCEEDED") {
      rows.push({ ...base, title: `دفعة بـ ${method}`, status: "اتأكدت", tone: "ok" });
    } else if (p.status === "PENDING") {
      rows.push({ ...base, title: `تحويل بـ ${method}`, status: "مستنية المراجعة", tone: "wait" });
    } else {
      rows.push({
        ...base,
        title: `تحويل بـ ${method}`,
        status: p.note?.includes("قبل مراجعة")
          ? "ماتأكدتش (الحجز اتلغى قبل المراجعة)"
          : "اترفضت",
        tone: "bad",
      });
    }
  }
  return rows;
}
