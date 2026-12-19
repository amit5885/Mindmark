import type { ReactElement } from "react";

type variant = "primary" | "secondary";

interface ButtonProps {
  variant: variant;
  size?: "sm" | "md" | "lg";
  text: string;
  startIcon?: ReactElement;
  endIcon?: ReactElement;
  fullWidth?: boolean;
  loading?: boolean;
  onClick?: () => void;
  /** "submit" inside a form; defaults to "button" so it never submits by accident. */
  type?: "button" | "submit";
}

const variantStyle = {
  primary: "bg-purple-600  text-white",
  secondary: "bg-purple-200  text-purple-600",
};

const sizeStyles = {
  lg: "px-8 py-4 text-xl rounded-xl",
  md: "px-4 py-2 text-md rounded-md",
  sm: "px-2 py-1 text-sm rounded-sm",
};

const defaultStyles =
  "px-0 py-2 gap-2 text-md rounded-md font-light flex justify-center items-center cursor-pointer";

export const Button = ({
  variant,
  size,
  text,
  startIcon,
  endIcon,
  fullWidth,
  loading,
  onClick,
  type = "button",
}: ButtonProps) => {
  return (
    <button
      className={
        sizeStyles[size || "md"] +
        " " +
        variantStyle[variant] +
        " " +
        defaultStyles +
        " " +
        `${fullWidth ? "w-full flex justify-center items-center" : ""}` +
        " " +
        `${loading ? "opacity-50" : ""}`
      }
      type={type}
      disabled={loading}
      aria-busy={loading || undefined}
      onClick={onClick}
    >
      {startIcon}
      {text}
      {endIcon}
    </button>
  );
};
