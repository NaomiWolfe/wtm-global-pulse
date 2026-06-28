import { Card } from "../ui/Card";

interface PulseInfoBoxProps {
  count: number;
  visible: boolean;
}

export function PulseInfoBox({ count, visible }: PulseInfoBoxProps) {
  return (
    <div
      aria-hidden={!visible}
      className={`pointer-events-none absolute bottom-6 left-6 right-6 sm:right-auto z-overlay transition-opacity duration-300 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <Card className="px-5 py-4">
        <p className="text-sm sm:text-xs font-bold tracking-wider text-wtm-jade uppercase">
          Live Community Pulse
        </p>
        <p className="mt-1 text-5xl sm:text-4xl font-bold text-wtm-blue tabular-nums">
          {count.toLocaleString()}
        </p>
        <p className="mt-1 text-lg sm:text-sm font-medium text-wtm-charcoal">
           Global WTM Ambassadors
        </p>
      </Card>
    </div>
  );
}
