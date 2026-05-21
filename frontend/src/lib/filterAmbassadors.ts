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
