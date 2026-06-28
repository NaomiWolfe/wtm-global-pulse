import type { ReactNode } from "react";

export type CardVariant = "overlay" | "popover";

export interface CardProps {
  variant?: CardVariant;
  className?: string;
  children: ReactNode;
}

const VARIANTS: Record<CardVariant, string> = {
  overlay: "rounded-card bg-white/95 shadow-xl ring-1 ring-black/5 backdrop-blur-sm",
  popover: "rounded-card bg-white shadow-xl ring-1 ring-black/5",
};

export function Card({ variant = "overlay", className, children }: CardProps) {
  const base = VARIANTS[variant];
  return <div className={className ? `${base} ${className}` : base}>{children}</div>;
}
