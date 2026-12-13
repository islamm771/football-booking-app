
"use client";

import {
    createOnlineBooking,
    type BookingActionState,
} from "@/app/fields/[id]/book/actions";
import {
    calcPrice,
    depositOf,
    type PriceRule,
} from "@/lib/pricing";
import { useRouter } from "next/navigation";
import { useActionState, useMemo, useState } from "react";

export type Method = "INSTAPAY" | "VODAFONE_CASH" | "ORANGE_CASH";

export type AvailabilityRule = {
  id: string;
  opensAtMin: number;
  closesAtMin: number;
};

export type BookingTimeSelectorProps = {
  fieldId: string;
  selectedDate: string;
  dayOfWeek: number;
  nowMin: number;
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

export function useBookingTimeSelector({
  fieldId,
  selectedDate,
  dayOfWeek,
  nowMin,
  rules,
  minDurationMinutes,
  durationStepMinutes,
  bookedIntervals,
  priceRules,
  fallbackPrice,
  instapayNumber,
  vodafoneCashNumber,
  orangeCashNumber,
}: BookingTimeSelectorProps) {
  const router = useRouter();

  const [state, formAction, pending] = useActionState(
    createOnlineBooking,
    initialState,
  );

  // Form state
  const [step, setStep] = useState(1);
  const [startTime, setStartTime] = useState<number | "">("");
  const [duration, setDuration] = useState(minDurationMinutes);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<Method | "">("");
  const [transactionRef, setTransactionRef] = useState("");
  const [copied, setCopied] = useState(false);

  // Available payment methods
  const methods = useMemo(
    () =>
      [
        { value: "INSTAPAY", label: "إنستا باي", number: instapayNumber },
        {
          value: "VODAFONE_CASH",
          label: "فودافون كاش",
          number: vodafoneCashNumber,
        },
        {
          value: "ORANGE_CASH",
          label: "أورانج كاش",
          number: orangeCashNumber,
        },
      ].filter(
        (method): method is {
          value: Method;
          label: string;
          number: string;
        } => !!method.number,
      ),
    [instapayNumber, vodafoneCashNumber, orangeCashNumber],
  );

  const selectedMethod = methods.find(
    (method) => method.value === paymentMethod,
  );

  // Available start times
  const startOptions = useMemo(() => {
    return rules.flatMap((rule) => {
      const options: { value: number; ruleId: string }[] = [];

      for (
        let time = rule.opensAtMin;
        time + minDurationMinutes <= rule.closesAtMin;
        time += durationStepMinutes
      ) {
        if (time <= nowMin) continue;

        const hasConflict = bookedIntervals.some(
          (booking) =>
            time < booking.endMin &&
            time + minDurationMinutes > booking.startMin,
        );

        if (!hasConflict) {
          options.push({ value: time, ruleId: rule.id });
        }
      }

      return options;
    });
  }, [
    rules,
    minDurationMinutes,
    durationStepMinutes,
    bookedIntervals,
    nowMin,
  ]);

  const selectedRule = rules.find(
    (rule) =>
      startTime !== "" &&
      startTime >= rule.opensAtMin &&
      startTime + minDurationMinutes <= rule.closesAtMin,
  );

  // Available durations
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
        (booking) =>
          startTime < booking.endMin &&
          startTime + minutes > booking.startMin,
      );

      if (hasConflict) break;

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
    startTime !== "" && validDuration > 0
      ? startTime + validDuration
      : null;

  // Price calculation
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

  // Egyptian phone validation
  const normalizedPhone = customerPhone
    .replace(/[٠-٩]/g, (char) =>
      String("٠١٢٣٤٥٦٧٨٩".indexOf(char)),
    )
    .replace(/\D/g, "");

  const phoneOk = /^01[0125]\d{8}$/.test(normalizedPhone);

  function handleStartTimeChange(value: string) {
    setStartTime(value === "" ? "" : Number(value));
    setDuration(minDurationMinutes);
  }

  function handlePaymentMethodChange(method: Method) {
    setPaymentMethod(method);
    setTransactionRef("");
  }

  async function copyNumber(number: string) {
    try {
      await navigator.clipboard.writeText(number);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may not be available.
    }
  }

  function refreshAvailability() {
    router.refresh();
    setStartTime("");
    setStep(1);
  }

  return {
    // Server action
    state,
    formAction,
    pending,

    // Form state
    step,
    setStep,
    startTime,
    duration,
    setDuration,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
    paymentMethod,
    transactionRef,
    setTransactionRef,
    copied,

    // Derived data
    methods,
    selectedMethod,
    startOptions,
    durationOptions,
    validDuration,
    endTime,
    total,
    deposit,
    phoneOk,

    // Handlers
    handleStartTimeChange,
    handlePaymentMethodChange,
    copyNumber,
    refreshAvailability,
  };
}
