import type { Ambassador } from "../types/ambassador";

export interface AppliedFilters {
  q: string;
  skills: string[];
  countries: string[];
}

export const EMPTY_FILTERS: AppliedFilters = {
  q: "",
  skills: [],
  countries: [],
};

export function applyFilters(
  ambassadors: Ambassador[],
  filters: AppliedFilters,
): Ambassador[] {
  const q = filters.q.trim().toLowerCase();
  const hasQ = q.length > 0;
  const hasSkills = filters.skills.length > 0;
  const hasCountries = filters.countries.length > 0;

  if (!hasQ && !hasSkills && !hasCountries) return ambassadors;

  return ambassadors.filter((a) => {
    if (hasCountries && !filters.countries.includes(a.location.country)) {
      return false;
    }
    if (hasSkills && !filters.skills.some((s) => a.expertise.includes(s))) {
      return false;
    }
    if (hasQ) {
      const haystack =
        `${a.name} ${a.location.city} ${a.expertise.join(" ")}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}
