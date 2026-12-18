// آمن للاستخدام في الـ client والـ server (مفيش imports تقيلة)
export const REFUND_METHODS = ["CASH", "INSTAPAY", "VODAFONE_CASH", "ORANGE_CASH"] as const;
export type RefundMethod = (typeof REFUND_METHODS)[number];

export const REFUND_METHOD_LABELS: Record<RefundMethod, string> = {
  CASH: "كاش",
  INSTAPAY: "إنستا باي",
  VODAFONE_CASH: "فودافون كاش",
  ORANGE_CASH: "أورانج كاش",
};

export function isRefundMethod(v: unknown): v is RefundMethod {
  return typeof v === "string" && (REFUND_METHODS as readonly string[]).includes(v);
}

/**
 * أنسب طريقة ورقم للرد: آخر دفعة ناجحة بمحفظة (إنستا/فودافون/أورانج) والرقم اللي العميل حوّل منه.
 * لو كل الدفع كان كاش: كاش من غير رقم.
 */
export function refundHintFrom(
  payments: {
    kind: string;
    status: string;
    method: string;
    senderPhone: string | null;
    paidAt: Date;
  }[],
): { method: RefundMethod; phone: string | null } {
  const wallet = payments
    .filter((p) => p.kind === "PAYMENT" && p.status === "SUCCEEDED" && p.method !== "CASH")
    .sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime())
    .find((p) => isRefundMethod(p.method));

  return wallet
    ? { method: wallet.method as RefundMethod, phone: wallet.senderPhone }
    : { method: "CASH", phone: null };
}

export type RefundHint = ReturnType<typeof refundHintFrom>;
