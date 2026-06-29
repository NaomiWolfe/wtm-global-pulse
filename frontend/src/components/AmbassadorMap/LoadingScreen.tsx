import { useEffect, useState } from "react";

import { Card } from "../../ui/Card";
import { SpinnerIcon } from "../../ui/icons";

const LOADING_PHRASES = [
  "Gathering ambassadors around the world…",
  "Connecting Women Techmakers across continents…",
  "Mapping the global community…",
  "Loading your WTM ambassador map…",
];

export const LoadingScreen = () => {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setIdx((i) => (i + 1) % LOADING_PHRASES.length);
    }, 2500);
    return () => clearInterval(id);
  }, []);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-0 z-toast grid place-items-center bg-white/70 px-4 backdrop-blur-sm"
    >
      <Card className="flex max-w-sm flex-col items-center gap-4 px-8 py-6 text-center">
        <SpinnerIcon className="size-10 animate-spin text-wtm-blue" />
        <p className="text-base font-medium text-wtm-charcoal">
          {LOADING_PHRASES[idx]}
        </p>
      </Card>
    </div>
  );
};
