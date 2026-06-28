import type { ChangeEvent } from "react";

import { Card } from "../../ui/Card";

interface RegionPanelProps {
  countries: string[];
  selected: string[];
  search: string;
  onSearchChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onToggle: (country: string) => void;
}

export function RegionPanel({
  countries,
  selected,
  search,
  onSearchChange,
  onToggle,
}: RegionPanelProps) {
  return (
    <Card variant="popover" className="absolute top-full right-0 mt-2 w-64 p-2">
      <input
        type="search"
        value={search}
        onChange={onSearchChange}
        placeholder="Filter countries…"
        aria-label="Filter countries"
        autoFocus
        className="mb-2 w-full rounded-lg border border-neutral-200 px-2 py-1 text-sm text-wtm-charcoal focus:border-wtm-blue focus:outline-none"
      />
      <ul className="max-h-72 overflow-y-auto">
        {countries.map((country) => (
          <li key={country}>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-wtm-charcoal hover:bg-neutral-100">
              <input
                type="checkbox"
                checked={selected.includes(country)}
                onChange={() => onToggle(country)}
                className="size-4 accent-wtm-blue"
              />
              <span>{country}</span>
            </label>
          </li>
        ))}
        {countries.length === 0 && (
          <li className="px-2 py-2 text-sm text-wtm-charcoal/60">
            No countries match
          </li>
        )}
      </ul>
    </Card>
  );
}
