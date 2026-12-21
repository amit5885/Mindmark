import { cx } from "../../lib/cx";

/** The looks of Button, also used by links that look like buttons. */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-accent text-accent-fg hover:bg-accent-hover",
  secondary: "bg-surface text-fg border border-line hover:bg-surface-hover",
  ghost: "text-fg hover:bg-surface-hover",
  danger: "bg-surface text-danger border border-line hover:bg-danger-soft",
};

export const SIZES = {
  sm: "h-8 px-3 text-sm gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
};

export const buttonBase =
  "inline-flex items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60";

/** Button looks for a link (an <a> or router <Link>) that leads somewhere. */
export function buttonClass(variant: ButtonVariant = "secondary", size: "sm" | "md" = "md") {
  return cx(buttonBase, VARIANTS[variant], SIZES[size]);
}
