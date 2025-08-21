import type { ReactElement } from "react";

type variant = "primary" | "secondary";

export interface ButtonProps {
  variant: variant;
  size?: "sm" | "md" | "lg";
  text: string;
  startIcon?: ReactElement;
  endIcon?: ReactElement;
  onClick?: () => void;
}

const variantStyle = {
  primary: "bg-purple-600 hover:bg-purple-700 text-white",
  secondary: "bg-purple-400 hover:bg-purple-500 text-white",
};

const sizeStyles = {
  lg: "px-8 py-4 text-xl rounded-xl",
  md: "px-4 py-2 text-md rounded-md",
  sm: "px-2 py-1 text-sm rounded-sm",
};

export const Button = (props: ButtonProps) => {
  return (
    <button
      className={
        sizeStyles[props.size || "md"] + " " + variantStyle[props.variant]
      }
    >
      <div className="flex items-center gap-1">
        {props.startIcon}
        {props.text}
        {props.endIcon}
      </div>
    </button>
  );
};
