import { forwardRef, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { cx } from "../../lib/cx";

interface IconButtonProps extends Omit<ComponentPropsWithoutRef<"button">, "children"> {
  /** Says what the button does, for screen readers and as a tooltip. */
  label: string;
  icon: ReactNode;
}

/** A square button showing only an icon. Forwards its ref so menus can anchor to it. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, className, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors cursor-pointer hover:bg-surface-hover hover:text-fg",
        className,
      )}
      {...rest}
    >
      {icon}
    </button>
  );
});
