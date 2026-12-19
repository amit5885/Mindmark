import { useId, type ChangeEvent, type Ref } from "react";

interface InputProps {
  /** Visible label; also what screen readers announce. */
  label?: string;
  placeholder?: string;
  name?: string;
  type?: "text" | "email" | "password" | "url";
  value?: string;
  onChange?: (value: string) => void;
  /** Shown under the field, and marks it invalid for screen readers. */
  error?: string;
  autoComplete?: string;
  ref?: Ref<HTMLInputElement>;
}

export function Input({
  label,
  placeholder,
  name,
  type = "text",
  value,
  onChange,
  error,
  autoComplete,
  ref,
}: InputProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="m-2">
      {label && (
        <label htmlFor={id} className="block text-sm text-gray-700 mb-1">
          {label}
        </label>
      )}
      <input
        id={id}
        ref={ref}
        name={name}
        type={type}
        value={value}
        onChange={onChange && ((e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value))}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`w-full px-4 py-2 border rounded focus:outline-purple-400 ${
          error ? "border-red-500" : "border-gray-300"
        }`}
      />
      {error && (
        <p id={errorId} className="text-sm text-red-600 mt-1">
          {error}
        </p>
      )}
    </div>
  );
}
