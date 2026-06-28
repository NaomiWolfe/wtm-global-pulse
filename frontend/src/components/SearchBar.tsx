import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";

import type { AppliedFilters } from "../lib/filterAmbassadors";

interface SearchBarProps {
  filters: AppliedFilters;
  onChange: (filters: AppliedFilters) => void;
  skills: string[];
  countries: string[];
  onNearMe: () => void;
  nearbyActive: boolean;
  nearbyPending: boolean;
  onClearNearby: () => void;
}

type OpenDropdown = "skills" | "region" | null;

const DEBOUNCE_MS = 300;

export function SearchBar({
  filters,
  onChange,
  skills,
  countries,
  onNearMe,
  nearbyActive,
  nearbyPending,
  onClearNearby,
}: SearchBarProps) {
  const inputId = useId();
  const [localQ, setLocalQ] = useState(filters.q);
  const [openDropdown, setOpenDropdown] = useState<OpenDropdown>(null);
  const [regionSearch, setRegionSearch] = useState("");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [headerSlotEl, setHeaderSlotEl] = useState<HTMLElement | null>(null);
  const containerRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setHeaderSlotEl(document.getElementById("header-filter-slot"));
  }, []);

  useEffect(() => {
    setLocalQ((current) => (current === filters.q ? current : filters.q));
  }, [filters.q]);

  useEffect(() => {
    if (localQ === filters.q) return;
    const id = setTimeout(() => {
      onChange({ ...filters, q: localQ });
    }, DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [localQ, filters, onChange]);

  useEffect(() => {
    if (!openDropdown) return;

    function handleDocClick(event: globalThis.MouseEvent) {
      const container = containerRef.current;
      if (container && !container.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    }
    function handleDocKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") setOpenDropdown(null);
    }

    document.addEventListener("mousedown", handleDocClick);
    document.addEventListener("keydown", handleDocKey);
    return () => {
      document.removeEventListener("mousedown", handleDocClick);
      document.removeEventListener("keydown", handleDocKey);
    };
  }, [openDropdown]);

  const filteredCountries = useMemo(() => {
    const q = regionSearch.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter((c) => c.toLowerCase().includes(q));
  }, [countries, regionSearch]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    setLocalQ(event.target.value);
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      if (localQ !== filters.q) onChange({ ...filters, q: localQ });
    }
  }

  function toggleSkillsDropdown() {
    setOpenDropdown((d) => (d === "skills" ? null : "skills"));
  }

  function toggleRegionDropdown() {
    setRegionSearch("");
    setOpenDropdown((d) => (d === "region" ? null : "region"));
  }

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

  function clearSkills(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    onChange({ ...filters, skills: [] });
  }

  function clearCountries(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    onChange({ ...filters, countries: [] });
  }

  function handleRegionSearchChange(event: ChangeEvent<HTMLInputElement>) {
    setRegionSearch(event.target.value);
  }

  const skillsCount = filters.skills.length;
  const skillsLabel = skillsCount > 0 ? `Skills (${skillsCount})` : "Skills";
  const countriesCount = filters.countries.length;
  const regionLabel =
    countriesCount === 0
      ? "Region"
      : countriesCount === 1
        ? `Region: ${filters.countries[0]}`
        : `Region (${countriesCount})`;
  const activeFilterCount = skillsCount + countriesCount;

  return (
    <>
      <form
        ref={containerRef}
        role="search"
        onSubmit={handleSubmit}
        className="pointer-events-auto absolute top-4 left-1/2 z-overlay-elevated flex w-[720px] max-w-[92vw] -translate-x-1/2 items-center gap-1 rounded-full bg-white/95 px-2 py-2 shadow-xl ring-1 ring-black/5 backdrop-blur-sm"
      >
        <label htmlFor={inputId} className="sr-only">
          Search ambassadors by name, city, or specialty
        </label>
        <SearchIcon className="ml-2 size-5 shrink-0 text-wtm-charcoal/60" />
        <input
          id={inputId}
          type="search"
          value={localQ}
          onChange={handleInputChange}
          onKeyDown={handleInputKeyDown}
          placeholder="Search by name or bio…"
          className="min-w-0 flex-1 bg-transparent px-2 py-1 text-sm text-wtm-charcoal placeholder:text-wtm-charcoal/60 focus:outline-none"
        />

        <button type="submit" className="sr-only">Search</button>

        <div className="mx-1 h-6 w-px bg-neutral-200" aria-hidden="true" />
        <NearMeButton
          active={nearbyActive}
          pending={nearbyPending}
          onActivate={onNearMe}
          onClear={onClearNearby}
        />

        <div className="hidden items-center gap-1 sm:flex">
          <div className="mx-1 h-6 w-px bg-neutral-200" aria-hidden="true" />

          <DropdownTrigger
            label={skillsLabel}
            isOpen={openDropdown === "skills"}
            isActive={skillsCount > 0}
            onToggle={toggleSkillsDropdown}
            onClear={clearSkills}
            clearLabel="Clear skills filter"
          >
            {openDropdown === "skills" && (
              <SkillsPanel
                skills={skills}
                selected={filters.skills}
                onToggle={toggleSkill}
              />
            )}
          </DropdownTrigger>

          <DropdownTrigger
            label={regionLabel}
            isOpen={openDropdown === "region"}
            isActive={countriesCount > 0}
            onToggle={toggleRegionDropdown}
            onClear={clearCountries}
            clearLabel="Clear region filter"
          >
            {openDropdown === "region" && (
              <RegionPanel
                countries={filteredCountries}
                selected={filters.countries}
                search={regionSearch}
                onSearchChange={handleRegionSearchChange}
                onToggle={toggleCountry}
              />
            )}
          </DropdownTrigger>
        </div>
      </form>

      {headerSlotEl &&
        createPortal(
          <button
            type="button"
            onClick={() => setIsFilterOpen(true)}
            aria-label="Open filters"
            className="relative flex size-9 items-center justify-center rounded-full text-wtm-charcoal hover:bg-neutral-100 sm:hidden"
          >
            <FilterIcon className="size-5" />
            {activeFilterCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-wtm-blue text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>,
          headerSlotEl,
        )}

      {isFilterOpen && (
        <FilterModal
          filters={filters}
          onChange={onChange}
          skills={skills}
          countries={countries}
          onClose={() => setIsFilterOpen(false)}
        />
      )}
    </>
  );
}

interface NearMeButtonProps {
  active: boolean;
  pending: boolean;
  onActivate: () => void;
  onClear: () => void;
}

function NearMeButton({ active, pending, onActivate, onClear }: NearMeButtonProps) {
  return (
    <button
      type="button"
      onClick={active ? onClear : onActivate}
      disabled={pending}
      aria-pressed={active}
      aria-label={
        active ? "Clear near me filter" : "Find ambassadors near me"
      }
      data-active={active}
      className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-wtm-charcoal hover:bg-neutral-100 disabled:opacity-60 data-[active=true]:bg-wtm-blue data-[active=true]:text-white data-[active=true]:hover:bg-wtm-blue/90"
    >
      <LocationIcon className="size-4" />
      <span className="hidden sm:inline">
        {pending ? "Locating…" : "Near me"}
      </span>
      {active && <CloseIcon className="size-3" />}
    </button>
  );
}

interface DropdownTriggerProps {
  label: string;
  isOpen: boolean;
  isActive: boolean;
  onToggle: () => void;
  onClear: (event: MouseEvent<HTMLButtonElement>) => void;
  clearLabel: string;
  children: React.ReactNode;
}

function DropdownTrigger({
  label,
  isOpen,
  isActive,
  onToggle,
  onClear,
  clearLabel,
  children,
}: DropdownTriggerProps) {
  return (
    <div className="relative">
      <div
        className="flex items-center rounded-full data-[open=true]:bg-neutral-100"
        data-open={isOpen}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-haspopup="true"
          aria-expanded={isOpen}
          className="flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium text-wtm-charcoal hover:bg-neutral-100"
        >
          <span className="max-w-40 truncate">{label}</span>
          {!isActive && <ChevronDownIcon className="size-4" />}
        </button>
        {isActive && (
          <button
            type="button"
            onClick={onClear}
            aria-label={clearLabel}
            className="mr-1 grid size-5 shrink-0 place-items-center rounded-full text-wtm-charcoal/70 hover:bg-wtm-charcoal/15"
          >
            <CloseIcon className="size-3" />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

interface SkillsPanelProps {
  skills: string[];
  selected: string[];
  onToggle: (skill: string) => void;
}

function SkillsPanel({ skills, selected, onToggle }: SkillsPanelProps) {
  return (
    <div className="absolute top-full right-0 mt-2 w-56 rounded-card bg-white p-2 shadow-xl ring-1 ring-black/5">
      <ul className="max-h-72 overflow-y-auto">
        {skills.map((skill) => (
          <li key={skill}>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-wtm-charcoal hover:bg-neutral-100">
              <input
                type="checkbox"
                checked={selected.includes(skill)}
                onChange={() => onToggle(skill)}
                className="size-4 accent-wtm-blue"
              />
              <span>{skill}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface RegionPanelProps {
  countries: string[];
  selected: string[];
  search: string;
  onSearchChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onToggle: (country: string) => void;
}

function RegionPanel({
  countries,
  selected,
  search,
  onSearchChange,
  onToggle,
}: RegionPanelProps) {
  return (
    <div className="absolute top-full right-0 mt-2 w-64 rounded-card bg-white p-2 shadow-xl ring-1 ring-black/5">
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
    </div>
  );
}

interface FilterModalProps {
  filters: AppliedFilters;
  onChange: (filters: AppliedFilters) => void;
  skills: string[];
  countries: string[];
  onClose: () => void;
}

function FilterModal({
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

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    function handleKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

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

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Filters"
      className="fixed inset-0 z-modal flex flex-col justify-end"
    >
      <button
        type="button"
        aria-label="Close filters"
        onClick={onClose}
        className="absolute inset-0 bg-black/40"
      />
      <div className="relative flex h-[85vh] flex-col rounded-t-sheet bg-white shadow-2xl">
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
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="grid size-8 place-items-center rounded-full text-wtm-charcoal hover:bg-neutral-100"
            >
              <CloseIcon className="size-4" />
            </button>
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
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-full bg-wtm-blue py-3 text-sm font-semibold text-white hover:bg-wtm-blue/90"
          >
            Show results
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

interface FilterTabProps {
  label: string;
  count: number;
  isActive: boolean;
  onClick: () => void;
}

function FilterTab({ label, count, isActive, onClick }: FilterTabProps) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={isActive}
      onClick={onClick}
      data-active={isActive}
      className="relative flex-1 px-4 py-3 text-sm font-medium text-wtm-charcoal/60 data-[active=true]:text-wtm-blue"
    >
      <span>{label}</span>
      {count > 0 && (
        <span
          data-active={isActive}
          className="ml-1.5 inline-grid min-w-5 place-items-center rounded-full bg-neutral-200 px-1.5 text-xs font-semibold text-wtm-charcoal data-[active=true]:bg-wtm-blue data-[active=true]:text-white"
        >
          {count}
        </span>
      )}
      {isActive && (
        <span className="absolute right-4 bottom-0 left-4 h-0.5 rounded-full bg-wtm-blue" />
      )}
    </button>
  );
}

function FilterIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M7 12h10" />
      <path d="M10 18h4" />
    </svg>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function LocationIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </svg>
  );
}

function ChevronDownIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}
