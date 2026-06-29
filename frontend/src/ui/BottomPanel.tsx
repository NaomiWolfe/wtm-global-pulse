import type { ReactNode } from "react";

export interface BottomPanelProps {
  ariaLabel?: string;
  className?: string;
  children: ReactNode;
}

const BASE =
  "pointer-events-auto absolute inset-x-0 bottom-0 z-overlay flex max-h-[60vh] flex-col overflow-hidden rounded-t-sheet bg-white shadow-2xl ring-1 ring-black/5";

export const BottomPanel = ({
  ariaLabel,
  className,
  children,
}: BottomPanelProps) => (
  <div
    role="region"
    aria-label={ariaLabel}
    className={className ? `${BASE} ${className}` : BASE}
  >
    {children}
  </div>
);
