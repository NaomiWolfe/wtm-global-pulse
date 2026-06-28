import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "ghost" | "ghost-subtle";
export type ButtonSize = "sm" | "md" | "lg" | "icon-sm" | "icon-md" | "icon-lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const BASE =
  "inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wtm-blue";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "rounded-pill bg-wtm-blue text-white font-semibold hover:bg-wtm-blue/90",
  ghost:
    "rounded-pill text-wtm-charcoal font-medium hover:bg-neutral-100 data-[active=true]:bg-wtm-blue data-[active=true]:text-white data-[active=true]:hover:bg-wtm-blue/90",
  "ghost-subtle":
    "rounded-pill text-wtm-charcoal/70 hover:bg-wtm-charcoal/15",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-4 py-2 text-sm",
  lg: "px-4 py-3 text-sm",
  "icon-sm": "size-5",
  "icon-md": "size-8",
  "icon-lg": "size-9",
};

export function Button({
  variant = "ghost",
  size = "sm",
  type,
  className,
  children,
  ...rest
}: ButtonProps) {
  const cls = `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${className ?? ""}`.trim();
  return (
    <button type={type ?? "button"} className={cls} {...rest}>
      {children}
    </button>
  );
}
