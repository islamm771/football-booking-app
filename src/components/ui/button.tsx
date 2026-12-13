
import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

type ButtonVariant =
  | "primary"
  | "danger"
  | "secondary"
  | "success"
  | "search"
  | "solid";

type ButtonSize = "sm" | "md" | "lg" | "xl";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variants: Record<ButtonVariant, string> = {
  primary: "bg-blue-500/10 text-blue-400 hover:bg-blue-500/20",
  danger: "bg-red-500/10 text-red-400 hover:bg-red-500/20",
  secondary: "bg-zinc-800 text-zinc-200 hover:bg-zinc-600",
  success: "bg-green-500/10 text-green-400 hover:bg-green-500/20",
  search: "bg-white text-black hover:bg-zinc-200",
  solid: "bg-green-500 text-black hover:bg-green-400",
};

const sizes: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs rounded-md",
  md: "px-4 py-2 text-sm rounded-lg",
  lg: "px-5 py-2.5 text-sm rounded-xl",
  xl: "px-6 py-3 text-base rounded-xl",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "cursor-pointer font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
