import { Button } from "../../ui/Button";
import { CloseIcon, LocationIcon } from "../../ui/icons";

interface NearMeButtonProps {
  active: boolean;
  pending: boolean;
  onActivate: () => void;
  onClear: () => void;
}

export function NearMeButton({ active, pending, onActivate, onClear }: NearMeButtonProps) {
  return (
    <Button
      onClick={active ? onClear : onActivate}
      disabled={pending}
      aria-pressed={active}
      aria-label={active ? "Clear near me filter" : "Find ambassadors near me"}
      data-active={active}
      className="shrink-0"
    >
      <LocationIcon className="size-4" />
      <span className="hidden sm:inline">
        {pending ? "Locating…" : "Near me"}
      </span>
      {active && <CloseIcon className="size-3" />}
    </Button>
  );
}
