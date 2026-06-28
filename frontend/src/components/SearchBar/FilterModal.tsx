import { useMemo, useState } from "react";

import { Button } from "../../ui/Button";
import { CloseIcon } from "../../ui/icons";
import { Sheet } from "../../ui/Sheet";
import type { AppliedFilters } from "../../lib/filterAmbassadors";

import { FilterTab } from "./FilterTab";

interface FilterModalProps {
  filters: AppliedFilters;
  onChange: (filters: AppliedFilters) => void;
  skills: string[];
  countries: string[];
  onClose: () => void;
}

export function FilterModal({
  filters,
  onChange,
  skills,
  countries,
  onClose,
}: FilterModalProps) {
  const [regionSearch, setRegionSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"skills" | "region">("skills");

  const filteredCountries = useMemo(() => {
    const q = regionSearch.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter((c) => c.toLowerCase().includes(q));
  }, [countries, regionSearch]);

  const activeCount = filters.skills.length + filters.countries.length;

  function toggleSkill(skill: string) {
    const next = filters.skills.includes(skill)
      ? filters.skills.filter((s) => s !== skill)
      : [...filters.skills, skill];
    onChange({ ...filters, skills: next });
  }

  function toggleCountry(country: string) {
    const next = filters.countries.includes(country)
      ? filters.countries.filter((c) => c !== country)
      : [...filters.countries, country];
    onChange({ ...filters, countries: next });
  }

  function clearAll() {
    onChange({ ...filters, skills: [], countries: [] });
  }

  return (
    <Sheet ariaLabel="Filters" onClose={onClose} className="h-[85vh] flex flex-col">
      <div className="flex justify-center pt-3 pb-1">
        <div className="h-1 w-10 rounded-full bg-neutral-300" />
      </div>
      <div className="flex items-center justify-between border-b border-neutral-100 px-5 pb-3">
        <h2 className="text-base font-semibold text-wtm-charcoal">Filters</h2>
        <div className="flex items-center gap-3">
          {activeCount > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="text-sm font-medium text-wtm-blue"
            >
              Clear all
            </button>
          )}
          <Button
            variant="ghost"
            size="icon-md"
            onClick={onClose}
            aria-label="Close"
          >
            <CloseIcon className="size-4" />
          </Button>
        </div>
      </div>
      <div role="tablist" className="flex border-b border-neutral-100 px-2">
        <FilterTab
          label="Skills"
          count={filters.skills.length}
          isActive={activeTab === "skills"}
          onClick={() => setActiveTab("skills")}
        />
        <FilterTab
          label="Region"
          count={filters.countries.length}
          isActive={activeTab === "region"}
          onClick={() => setActiveTab("region")}
        />
      </div>
      {activeTab === "skills" ? (
        <div
          role="tabpanel"
          className="flex-1 overflow-y-auto overscroll-contain px-5 py-4"
        >
          <div className="grid grid-cols-2 gap-2">
            {skills.map((skill) => {
              const checked = filters.skills.includes(skill);
              return (
                <label
                  key={skill}
                  data-checked={checked}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2.5 text-sm text-wtm-charcoal data-[checked=true]:border-wtm-blue data-[checked=true]:bg-wtm-blue/5"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSkill(skill)}
                    className="size-4 accent-wtm-blue"
                  />
                  <span className="truncate">{skill}</span>
                </label>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          role="tabpanel"
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="px-5 pt-4 pb-2">
            <input
              type="search"
              value={regionSearch}
              onChange={(event) => setRegionSearch(event.target.value)}
              placeholder="Filter countries…"
              aria-label="Filter countries"
              className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm text-wtm-charcoal focus:border-wtm-blue focus:outline-none"
            />
          </div>
          <ul className="flex-1 divide-y divide-neutral-100 overflow-y-auto overscroll-contain px-5 pb-2">
            {filteredCountries.map((country) => {
              const checked = filters.countries.includes(country);
              return (
                <li key={country}>
                  <label className="flex cursor-pointer items-center gap-2 py-2.5 text-sm text-wtm-charcoal">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCountry(country)}
                      className="size-4 accent-wtm-blue"
                    />
                    <span>{country}</span>
                  </label>
                </li>
              );
            })}
            {filteredCountries.length === 0 && (
              <li className="py-6 text-center text-sm text-wtm-charcoal/60">
                No countries match
              </li>
            )}
          </ul>
        </div>
      )}
      <div className="border-t border-neutral-100 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button
          variant="primary"
          size="lg"
          onClick={onClose}
          className="w-full"
        >
          Show results
        </Button>
      </div>
    </Sheet>
  );
}
