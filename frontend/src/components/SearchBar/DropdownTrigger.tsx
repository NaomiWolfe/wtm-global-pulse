import { useRef, type MouseEvent, type ReactNode } from "react";

import { Button } from "../../ui/Button";
import { ChevronDownIcon, CloseIcon } from "../../ui/icons";
import { Popover } from "../../ui/Popover";

interface DropdownTriggerProps {
  label: string;
  open: boolean;
  isActive: boolean;
  onOpenChange: (open: boolean) => void;
  onClear: (event: MouseEvent<HTMLButtonElement>) => void;
  clearLabel: string;
  children: ReactNode;
}

export function DropdownTrigger({
  label,
  open,
  isActive,
  onOpenChange,
  onClear,
  clearLabel,
  children,
}: DropdownTriggerProps) {
  const triggerRef = useRef<HTMLDivElement>(null);
  return (
    <div className="relative">
      <div
        ref={triggerRef}
        className="flex items-center rounded-full data-[open=true]:bg-neutral-100"
        data-open={open}
      >
        <Button
          onClick={() => onOpenChange(!open)}
          aria-haspopup="true"
          aria-expanded={open}
        >
          <span className="max-w-40 truncate">{label}</span>
          {!isActive && <ChevronDownIcon className="size-4" />}
        </Button>
        {isActive && (
          <Button
            variant="ghost-subtle"
            size="icon-sm"
            onClick={onClear}
            aria-label={clearLabel}
            className="mr-1 shrink-0"
          >
            <CloseIcon className="size-3" />
          </Button>
        )}
      </div>
      <Popover open={open} onOpenChange={onOpenChange} anchorRef={triggerRef}>
        {children}
      </Popover>
    </div>
  );
}
