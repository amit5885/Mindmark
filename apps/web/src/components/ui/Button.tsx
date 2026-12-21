import type { ReactNode } from "react";
import { cx } from "../../lib/cx";
import { buttonBase, SIZES, VARIANTS, type ButtonVariant } from "./button-styles";
import { Spinner } from "./Spinner";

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
