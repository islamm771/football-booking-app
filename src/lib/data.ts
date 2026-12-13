export const days = [
    "الأحد",
    "الإثنين",
    "الثلاثاء",
    "الأربعاء",
    "الخميس",
    "الجمعة",
    "السبت",
];


export const statusUi: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "مستني المقدم", cls: "bg-yellow-500/10 text-yellow-400" },
  CONFIRMED: { label: "مؤكد", cls: "bg-green-500/10 text-green-400" },
  CANCELLED: { label: "ملغي", cls: "bg-red-500/10 text-red-400" },
  COMPLETED: { label: "تم", cls: "bg-blue-500/10 text-blue-400" },
  NO_SHOW: { label: "لم يحضر", cls: "bg-zinc-500/10 text-zinc-400" },
};

export const payUi: Record<string, string> = {
  UNPAID: "غير مدفوع",
  PARTIAL: "مدفوع جزئياً",
  PAID: "مدفوع بالكامل",
  REFUNDED: "مُسترد",
};

export const sourceUi: Record<string, string> = {
  ONLINE: "أونلاين",
  MANUAL: "يدوي",
  RECURRING: "ثابت",
  BLOCK: "إغلاق",
};