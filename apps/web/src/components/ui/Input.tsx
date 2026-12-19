import { useId, type ReactNode, type Ref } from "react";
import { cx } from "../../lib/cx";

export const fieldClass =
  "w-full h-10 rounded-lg border bg-surface px-3 text-sm text-fg placeholder:text-muted transition-colors focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0";

interface InputProps {
  label: string;
  /** Small help text under the label. */
  hint?: string;
  placeholder?: string;
  name?: string;
  type?: "text" | "email" | "password" | "url";
  value?: string;
  onChange?: (value: string) => void;
  /** Shown under the field, and marks it invalid for screen readers. */
  error?: string;
  autoComplete?: string;
  autoFocus?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export function Input({ label, hint, error, onChange, ref, ...input }: InputProps) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        ref={ref}
        {...input}
        type={input.type ?? "text"}
        onChange={onChange && ((e) => onChange(e.target.value))}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cx(fieldClass, error ? "border-danger" : "border-line-strong")}
      />
    </FieldFrame>
  );
}

interface SelectProps<T extends string> {
  label: string;
  hint?: string;
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<{ value: T; label: string }>;
  error?: string;
}

/** The browser's own select: best on phones (native picker) and for keyboards. */
export function Select<T extends string>({ label, hint, value, onChange, options, error }: SelectProps<T>) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cx(fieldClass, "cursor-pointer", error ? "border-danger" : "border-line-strong")}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldFrame>
  );
}

function describedBy(id: string, hint?: string, error?: string): string | undefined {
  const ids = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

function FieldFrame({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-fg">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="-mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
