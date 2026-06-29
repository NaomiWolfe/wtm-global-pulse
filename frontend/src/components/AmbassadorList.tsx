import type { Ambassador } from "../types/ambassador";
import { Button } from "../ui/Button";
import { CloseIcon } from "../ui/icons";

import { AmbassadorListItem } from "./AmbassadorListItem";

export interface AmbassadorListProps {
  ambassadors: Ambassador[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClose?: () => void;
}

export const AmbassadorList = ({
  ambassadors,
  selectedId,
  onSelect,
  onClose,
}: AmbassadorListProps) => {
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex shrink-0 items-center justify-between border-b border-neutral-100 px-4 py-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-wtm-charcoal/70">
          {ambassadors.length} result{ambassadors.length === 1 ? "" : "s"}
        </p>
        {onClose && (
          <Button
            variant="ghost"
            size="icon-md"
            onClick={onClose}
            aria-label="Close results"
          >
            <CloseIcon className="size-4" />
          </Button>
        )}
      </div>
      {ambassadors.length === 0 ? (
        <div className="flex flex-1 items-center justify-center px-6 py-10 text-center text-sm text-wtm-charcoal/60">
          No ambassadors match your filters.
        </div>
      ) : (
        <ul className="flex-1 divide-y divide-neutral-100 overflow-y-auto">
          {ambassadors.map((a) => (
            <AmbassadorListItem
              key={a._id}
              ambassador={a}
              isSelected={selectedId === a._id}
              onSelect={onSelect}
            />
          ))}
        </ul>
      )}
    </div>
  );
};
