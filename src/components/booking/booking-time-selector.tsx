"use client";

import {
  createOnlineBooking,
  type BookingActionState,
} from "@/app/fields/[id]/book/actions";
import {
  DEPOSIT_PERCENT,
  calcPrice,
  depositOf,
  type PriceRule,
} from "@/lib/pricing";
import { formatDuration, formatTime } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { formatHoldAr, holdDurationMs, MIN_LEAD_MINUTES } from "@/lib/hold";
import { useActionState, useMemo, useState } from "react";

type Method = "INSTAPAY" | "VODAFONE_CASH" | "ORANGE_CASH";

type AvailabilityRule = {
  id: string;
  opensAtMin: number;
  closesAtMin: number;
};

type Props = {
  fieldId: string;
  selectedDate: string;
  dayOfWeek: number;
  nowMin: number;
  timezone: string;
  ownerPhone: string | null;
  rules: AvailabilityRule[];
  minDurationMinutes: number;
  durationStepMinutes: number;
  bookedIntervals: { startMin: number; endMin: number }[];
  priceRules: PriceRule[];
  fallbackPrice: number | null;
  instapayNumber: string | null;
  vodafoneCashNumber: string | null;
  orangeCashNumber: string | null;
};

const initialState: BookingActionState = {};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-gray-900 p-3 text-white outline-none focus:border-green-500";

const egp = (n: number) => `${n.toLocaleString("ar-EG")} جنيه`;

export default function BookingTimeSelector({
  fieldId,
  selectedDate,
  dayOfWeek,
  nowMin,
  timezone,
  ownerPhone,
  rules,
  minDurationMinutes,
  durationStepMinutes,
  bookedIntervals,
  priceRules,
  fallbackPrice,
  instapayNumber,
  vodafoneCashNumber,
  orangeCashNumber,
}: Props) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    createOnlineBooking,
    initialState,
  );

  const [step, setStep] = useState(1);
  const [startTime, setStartTime] = useState<number | "">("");
  const [duration, setDuration] = useState(minDurationMinutes);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<Method | "">("");
  const [transactionRef, setTransactionRef] = useState("");
  const [copied, setCopied] = useState(false);

  // طرق الدفع المتاحة = اللي صاحب الملعب ضاف ليها رقم
  const methods = useMemo(
    () =>
      [
        { value: "INSTAPAY", label: "إنستا باي", number: instapayNumber },
        { value: "VODAFONE_CASH", label: "فودافون كاش", number: vodafoneCashNumber },
        { value: "ORANGE_CASH", label: "أورانج كاش", number: orangeCashNumber },
      ].filter(
        (m): m is { value: Method; label: string; number: string } =>
          !!m.number,
      ),
    [instapayNumber, vodafoneCashNumber, orangeCashNumber],
  );

  const selectedMethod = methods.find((m) => m.value === paymentMethod);

  const startOptions = useMemo(() => {
    return rules.flatMap((rule) => {
      const options: { value: number; ruleId: string }[] = [];

      for (
        let time = rule.opensAtMin;
        time + minDurationMinutes <= rule.closesAtMin;
        time += durationStepMinutes
      ) {
        if (time - nowMin < MIN_LEAD_MINUTES) continue; // الوقت عدّى أو أقرب من ساعة (الحجز أونلاين لحد ساعة قبل الميعاد)

        const hasConflict = bookedIntervals.some(
          (b) => time < b.endMin && time + minDurationMinutes > b.startMin,
        );

        if (!hasConflict) options.push({ value: time, ruleId: rule.id });
      }

      return options;
    });
  }, [rules, minDurationMinutes, durationStepMinutes, bookedIntervals, nowMin]);

  const selectedRule = rules.find(
    (rule) =>
      startTime !== "" &&
      startTime >= rule.opensAtMin &&
      startTime + minDurationMinutes <= rule.closesAtMin,
  );

  const durationOptions = useMemo(() => {
    if (!selectedRule || startTime === "") return [];

    const options: number[] = [];
    const maxDuration = selectedRule.closesAtMin - startTime;

    for (
      let minutes = minDurationMinutes;
      minutes <= maxDuration;
      minutes += durationStepMinutes
    ) {
      const hasConflict = bookedIntervals.some(
        (b) => startTime < b.endMin && startTime + minutes > b.startMin,
      );

      if (hasConflict) break; // أي مدة أطول هتتقاطع كمان
      options.push(minutes);
    }

    return options;
  }, [
    selectedRule,
    startTime,
    minDurationMinutes,
    durationStepMinutes,
    bookedIntervals,
  ]);

  const validDuration = durationOptions.includes(duration)
    ? duration
    : (durationOptions[0] ?? 0);

  const endTime =
    startTime !== "" && validDuration > 0 ? startTime + validDuration : null;

  const total =
    startTime !== "" && validDuration > 0
      ? calcPrice(
        priceRules,
        fieldId,
        dayOfWeek,
        startTime,
        validDuration,
        fallbackPrice,
      )
      : null;

  const deposit = total != null ? depositOf(total) : null;

  const phoneOk = /^01[0125]\d{8}$/.test(
    customerPhone
      .replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)))
      .replace(/\D/g, ""),
  );

  async function copyNumber(n: string) {
    try {
      await navigator.clipboard.writeText(n);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }

  // ───────── بعد نجاح الحجز ─────────
  if (state.bookingId) {
    return (
      <div className="space-y-4 rounded-xl border border-green-500/20 bg-green-500/10 p-5">
        <p className="text-lg font-bold text-green-400">
          تم استلام طلب الحجز ⏳
        </p>
        <p className="text-sm text-gray-300">
          الحجز <strong>لسه مش مؤكد</strong>. هيتأكد أول ما صاحب الملعب يراجع
          التحويل. لو التحويل مش واصل أو المبلغ غلط هيتلغي الطلب.
        </p>
        <div className="space-y-2 text-sm text-white">
          <div className="flex justify-between">
            <span>رقم الحجز</span>
            <span dir="ltr" className="font-mono">
              {state.bookingId.slice(-8).toUpperCase()}
            </span>
          </div>
          <div className="flex justify-between">
            <span>إجمالي الحجز</span>
            <span>{egp(state.totalPrice ?? 0)}</span>
          </div>
          <div className="flex justify-between">
            <span>المقدم المحوّل ({DEPOSIT_PERCENT}%)</span>
            <span>{egp(state.depositAmount ?? 0)}</span>
          </div>
          <div className="flex justify-between">
            <span>المتبقي في الملعب</span>
            <span>
              {egp((state.totalPrice ?? 0) - (state.depositAmount ?? 0))}
            </span>
          </div>
        </div>
        {state.holdExpiresAt && (
          <p className="rounded-lg bg-yellow-500/10 p-3 text-sm leading-6 text-yellow-300">
            صاحب الملعب هيراجع التحويل لحد{" "}
            <strong>
              {new Date(state.holdExpiresAt).toLocaleString("ar-EG", {
                timeZone: timezone,
                weekday: "long",
                hour: "numeric",
                minute: "2-digit",
              })}
            </strong>
            . لو المهلة دي عدّت من غير مراجعة، الحجز بيتلغي وتتواصل مع الملعب
            لاسترجاع المقدم.
          </p>
        )}
        {state.statusPath && (
          <a
            href={state.statusPath}
            className="block rounded-xl bg-green-500 py-3 text-center font-bold text-black hover:bg-green-400"
          >
            تابع حالة حجزك
          </a>
        )}
        <p className="text-xs leading-6 text-gray-400">
          احفظ رابط «تابع حالة حجزك» (أو ضيفه في المفضلة): منه هتعرف لو الحجز اتأكد أو
          اتلغى، ورقم الملعب موجود فيه. احتفظ كمان برقم عملية التحويل.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="fieldId" value={fieldId} />
      <input type="hidden" name="date" value={selectedDate} />
      <input type="hidden" name="startMin" value={startTime} />
      <input type="hidden" name="durationMin" value={validDuration} />
      <input type="hidden" name="customerName" value={customerName} />
      <input type="hidden" name="customerPhone" value={customerPhone} />
      <input type="hidden" name="paymentMethod" value={paymentMethod} />
      <input type="hidden" name="transactionRef" value={transactionRef} />

      <div className="flex items-center gap-2">
        {[1, 2, 3].map((number) => (
          <div
            key={number}
            className={`flex-1 rounded-full py-2 text-center text-sm font-bold ${step >= number
              ? "bg-green-500 text-black"
              : "bg-gray-800 text-gray-400"
              }`}
          >
            {number === 1 ? "الموعد" : number === 2 ? "بياناتك" : "المقدم"}
          </div>
        ))}
      </div>

      {/* ───────── الخطوة 1: الموعد ───────── */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-300">
                وقت البداية
              </label>
              <select
                value={startTime}
                onChange={(e) => {
                  setStartTime(
                    e.target.value === "" ? "" : Number(e.target.value),
                  );
                  setDuration(minDurationMinutes);
                }}
                disabled={!startOptions.length}
                className={inputClass}
              >
                <option value="">اختار الوقت</option>
                {startOptions.map((option) => (
                  <option
                    key={`${option.ruleId}-${option.value}`}
                    value={option.value}
                  >
                    {formatTime(option.value)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-300">
                مدة الحجز
              </label>
              <select
                value={validDuration}
                onChange={(e) => setDuration(Number(e.target.value))}
                disabled={!durationOptions.length}
                className={inputClass}
              >
                {durationOptions.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {formatDuration(minutes)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {endTime !== null && (
            <div className="rounded-xl border border-green-500/20 bg-green-500/10 p-4">
              <p className="mb-2 text-sm text-gray-400">ملخص وقت الحجز</p>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-gray-400">من</p>
                  <p className="text-lg font-bold text-white">
                    {formatTime(startTime as number)}
                  </p>
                </div>
                <div className="text-green-400">←</div>
                <div>
                  <p className="text-xs text-gray-400">إلى</p>
                  <p className="text-lg font-bold text-white">
                    {formatTime(endTime)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400">المدة</p>
                  <p className="text-lg font-bold text-green-400">
                    {formatDuration(validDuration)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {!startOptions.length && (
            <p className="text-sm text-red-400">
              لا توجد مواعيد متاحة للحجز في هذا اليوم.
            </p>
          )}

          {startTime !== "" && total == null && (
            <p className="rounded-xl bg-yellow-500/10 p-4 text-sm text-yellow-400">
              السعر غير محدد لهذا الموعد.
            </p>
          )}

          <button
            type="button"
            onClick={() => setStep(2)}
            disabled={!startTime || !validDuration || total == null}
            className="w-full rounded-xl bg-green-500 py-4 font-bold text-black transition hover:bg-green-400 disabled:opacity-50"
          >
            التالي: بيانات العميل
          </button>
        </div>
      )}

      {/* ───────── الخطوة 2: بيانات العميل ───────── */}
      {step === 2 && endTime !== null && total != null && (
        <div className="space-y-5">
          <div>
            <label className="mb-2 block text-sm text-gray-300">
              اسم العميل
            </label>
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required
              minLength={2}
              maxLength={100}
              placeholder="اكتب اسمك"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              رقم الموبايل
            </label>
            <input
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              type="tel"
              dir="ltr"
              inputMode="tel"
              required
              maxLength={20}
              placeholder="01xxxxxxxxx"
              className={inputClass}
            />
            {customerPhone && !phoneOk && (
              <p className="mt-1 text-xs text-red-400">
                اكتب رقم موبايل مصري صحيح
              </p>
            )}
          </div>

          <div className="rounded-xl border border-green-500/20 bg-green-500/10 p-4">
            <p className="mb-2 text-sm text-gray-400">ملخص الحجز</p>
            <div className="flex justify-between text-sm text-white">
              <span>التاريخ</span>
              <span>{selectedDate}</span>
            </div>
            <div className="mt-2 flex justify-between text-sm text-white">
              <span>الموعد</span>
              <span>
                {formatTime(startTime as number)} - {formatTime(endTime)}
              </span>
            </div>
            <div className="mt-2 flex justify-between text-sm text-white">
              <span>المدة</span>
              <span>{formatDuration(validDuration)}</span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
              <span className="text-sm text-gray-300">إجمالي السعر</span>
              <strong className="text-xl text-green-400">{egp(total)}</strong>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-xl border border-white/10 py-4 font-bold text-white hover:bg-white/5"
            >
              رجوع
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              disabled={customerName.trim().length < 2 || !phoneOk}
              className="rounded-xl bg-green-500 py-4 font-bold text-black hover:bg-green-400 disabled:opacity-50"
            >
              التالي: المقدم
            </button>
          </div>
        </div>
      )}

      {/* ───────── الخطوة 3: المقدم ───────── */}
      {step === 3 && total != null && deposit != null && (
        <div className="space-y-5">
          <div className="rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-center">
            <p className="text-sm text-gray-300">
              المقدم المطلوب ({DEPOSIT_PERCENT}% من {egp(total)})
            </p>
            <p className="mt-1 text-3xl font-black text-green-400">
              {egp(deposit)}
            </p>
            <p className="mt-1 text-xs text-gray-400">
              لازم يتدفع عشان الحجز يتأكد
            </p>
          </div>

          {methods.length === 0 ? (
            <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-400">
              صاحب الملعب لسه مضافش أرقام للدفع. تواصل معاه مباشرة.
            </p>
          ) : (
            <>
              <div>
                <label className="mb-3 block text-sm font-medium text-gray-300">
                  1) اختار طريقة التحويل
                </label>
                <div className="grid gap-3 sm:grid-cols-3">
                  {methods.map((method) => (
                    <button
                      key={method.value}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(method.value);
                        setTransactionRef("");
                      }}
                      className={`rounded-xl border p-4 text-sm font-bold transition ${paymentMethod === method.value
                        ? "border-green-500 bg-green-500/10 text-green-400"
                        : "border-white/10 bg-gray-900 text-gray-300"
                        }`}
                    >
                      {method.label}
                    </button>
                  ))}
                </div>
              </div>

              {selectedMethod && (
                <div className="space-y-3 rounded-xl border border-green-500/20 bg-green-500/10 p-4">
                  <p className="text-sm text-gray-300">
                    2) حوّل <strong className="text-white">{egp(deposit)}</strong>{" "}
                    على {selectedMethod.label} رقم:
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <p
                      dir="ltr"
                      className="text-2xl font-bold text-green-400"
                    >
                      {selectedMethod.number}
                    </p>
                    <button
                      type="button"
                      onClick={() => copyNumber(selectedMethod.number)}
                      className="rounded-lg border border-green-500/40 px-3 py-1 text-xs text-green-400 hover:bg-green-500/10"
                    >
                      {copied ? "تم النسخ" : "نسخ"}
                    </button>
                  </div>

                  <label className="block text-sm text-gray-300">
                    3) اكتب رقم عملية التحويل
                  </label>
                  <input
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    dir="ltr"
                    placeholder="رقم العملية"
                    className={inputClass}
                  />
                  <p className="text-xs leading-6 text-gray-400">
                    صاحب الملعب هيراجع التحويل وبعدها الحجز يتأكد.
                    {startTime !== "" && (
                      <>
                        {" "}
                        مهلة المراجعة لحجزك:{" "}
                        <strong className="text-gray-200">
                          {formatHoldAr(
                            holdDurationMs((startTime - nowMin) * 60_000),
                          )}
                        </strong>
                        . لو عدّت من غير مراجعة الحجز بيتلغي وتتواصل مع الملعب
                        لاسترجاع المقدم.
                      </>
                    )}
                  </p>
                  {ownerPhone && (
                    <p className="text-xs leading-6 text-gray-400">
                      لأي استفسار قبل التحويل كلّم الملعب:{" "}
                      <a
                        href={`tel:${ownerPhone}`}
                        dir="ltr"
                        className="font-bold text-green-400 underline"
                      >
                        {ownerPhone}
                      </a>
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          {state.error && (
            <div className="space-y-3 rounded-xl bg-red-500/10 p-4 text-sm text-red-400">
              <p>{state.error}</p>
              <button
                type="button"
                onClick={() => {
                  router.refresh();
                  setStartTime("");
                  setStep(1);
                }}
                className="rounded-lg border border-red-400/40 px-3 py-1 text-xs hover:bg-red-500/10"
              >
                حدّث المواعيد واختار تاني
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-xl border border-white/10 py-4 font-bold text-white hover:bg-white/5"
            >
              رجوع
            </button>
            <button
              type="submit"
              disabled={
                pending || !selectedMethod || transactionRef.trim().length < 4
              }
              className="rounded-xl bg-green-500 py-4 font-bold text-black hover:bg-green-400 disabled:opacity-50"
            >
              {pending ? "جاري الإرسال..." : "تم التحويل، أرسل الطلب"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}