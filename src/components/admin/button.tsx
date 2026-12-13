
import { cn } from "@/lib/utils";
import { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "danger" | "secondary" | "success" | "search";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const variants: Record<ButtonVariant, string> = {
  primary: "bg-blue-500/10 text-blue-400 hover:bg-blue-500/20",
  danger: "bg-red-500/10 text-red-400 hover:bg-red-500/20",
  secondary: "bg-zinc-800 text-zinc-200 hover:bg-zinc-600",
  success: "bg-green-500/10 text-green-400 hover:bg-green-500/20",
  search: "bg-white text-black hover:bg-zinc-200",
};

export function Button({
  variant = "primary",
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "rounded-lg px-4 py-2 text-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
