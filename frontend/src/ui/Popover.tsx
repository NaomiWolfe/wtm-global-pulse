import { useEffect, useRef, type ReactNode, type RefObject } from "react";

export interface PopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchorRef?: RefObject<HTMLElement | null>;
  className?: string;
  children: ReactNode;
}

export const Popover = ({
  open,
  onOpenChange,
  anchorRef,
  className,
  children,
}: PopoverProps) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleDocClick = (event: globalThis.MouseEvent) => {
      const target = event.target as Node;
      const panel = ref.current;
      const anchor = anchorRef?.current;
      if (
        panel &&
        !panel.contains(target) &&
        (!anchor || !anchor.contains(target))
      ) {
        onOpenChange(false);
      }
    };

    const handleDocKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange(false);
    };

    document.addEventListener("mousedown", handleDocClick);
    document.addEventListener("keydown", handleDocKey);
    return () => {
      document.removeEventListener("mousedown", handleDocClick);
      document.removeEventListener("keydown", handleDocKey);
    };
  }, [open, onOpenChange, anchorRef]);

  if (!open) return null;

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
};
