
import type { InputHTMLAttributes } from "react";

interface FormInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue"> {
  label: string;
  value?: string | null;
  error?: string[];
  hint?: string;
}

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#080f0c] px-4 py-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-green-500 disabled:opacity-60";

const labelClass = "mb-2 block text-sm font-medium text-zinc-300";
const hintClass = "mt-1 text-xs text-zinc-500";
const errorClass = "mt-1 text-xs text-red-400";

export default function FormInput({
  name,
  label,
  value,
  error,
  hint,
  type = "text",
  disabled = false,
  className,
  ...props
}: FormInputProps) {
  return (
    <div>
      <label htmlFor={name} className={labelClass}>
        {label}
      </label>

      <input
        {...props}
        id={name}
        name={name}
        type={type}
        disabled={disabled}
        defaultValue={value ?? ""}
        className={`${inputClass} ${className ?? ""}`}
      />

      {hint && <p className={hintClass}>{hint}</p>}

      {error?.map((message) => (
        <p key={message} className={errorClass}>
          {message}
        </p>
      ))}
    </div>
  );
}
