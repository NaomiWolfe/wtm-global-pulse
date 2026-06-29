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

import { Button } from "../../ui/Button";
import { FilterIcon, SearchIcon } from "../../ui/icons";
import type { AppliedFilters } from "../../lib/filterAmbassadors";

import { DropdownTrigger } from "./DropdownTrigger";
import { FilterModal } from "./FilterModal";
import { NearMeButton } from "./NearMeButton";
import { RegionPanel } from "./RegionPanel";
import { SkillsPanel } from "./SkillsPanel";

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
    if (localQ === "") {
      onChange({ ...filters, q: "" });
      return;
    }
    const id = setTimeout(() => {
      onChange({ ...filters, q: localQ });
    }, DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [localQ, filters, onChange]);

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

  function setSkillsOpen(open: boolean) {
    setOpenDropdown(open ? "skills" : null);
  }

  function setRegionOpen(open: boolean) {
    if (open) setRegionSearch("");
    setOpenDropdown(open ? "region" : null);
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
        className="pointer-events-auto absolute top-4 left-4 z-overlay-elevated flex w-[560px] max-w-[calc(100vw-2rem)] items-center gap-1 rounded-full bg-white/95 px-2 py-2 shadow-xl ring-1 ring-black/5 backdrop-blur-sm"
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
            open={openDropdown === "skills"}
            isActive={skillsCount > 0}
            onOpenChange={setSkillsOpen}
            onClear={clearSkills}
            clearLabel="Clear skills filter"
          >
            <SkillsPanel
              skills={skills}
              selected={filters.skills}
              onToggle={toggleSkill}
            />
          </DropdownTrigger>

          <DropdownTrigger
            label={regionLabel}
            open={openDropdown === "region"}
            isActive={countriesCount > 0}
            onOpenChange={setRegionOpen}
            onClear={clearCountries}
            clearLabel="Clear region filter"
          >
            <RegionPanel
              countries={filteredCountries}
              selected={filters.countries}
              search={regionSearch}
              onSearchChange={handleRegionSearchChange}
              onToggle={toggleCountry}
            />
          </DropdownTrigger>
        </div>
      </form>

      {headerSlotEl &&
        createPortal(
          <Button
            variant="ghost"
            size="icon-lg"
            onClick={() => setIsFilterOpen(true)}
            aria-label="Open filters"
            className="relative sm:hidden"
          >
            <FilterIcon className="size-5" />
            {activeFilterCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-wtm-blue text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </Button>,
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
