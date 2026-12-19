import type { ReactNode } from "react";
import { cx } from "../../lib/cx";
import { Spinner } from "./Spinner";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  /** Shown before the text (replaced by a spinner while loading). */
  icon?: ReactNode;
  /** Busy: shows a spinner and ignores clicks. */
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  onClick?: () => void;
  /** "submit" inside a form; defaults to "button" so it never submits by accident. */
  type?: "button" | "submit";
  className?: string;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-accent text-accent-fg hover:bg-accent-hover",
  secondary: "bg-surface text-fg border border-line hover:bg-surface-hover",
  ghost: "text-fg hover:bg-surface-hover",
  danger: "bg-surface text-danger border border-line hover:bg-danger-soft",
};

const SIZES = {
  sm: "h-8 px-3 text-sm gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
};

export const buttonBase =
  "inline-flex items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60";

export function Button({
  children,
  variant = "secondary",
  size = "md",
  icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  onClick,
  type = "button",
  className,
}: ButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(buttonBase, VARIANTS[variant], SIZES[size], fullWidth && "w-full", className)}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}
