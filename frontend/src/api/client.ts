import type { Ambassador, GeoPoint } from "../types/ambassador";
import type { AppliedFilters } from "../lib/filterAmbassadors";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

const PAGE_LIMIT = 100;
const MAX_PAGES = 100;

interface RawAmbassador {
  _id: string;
  name: string;
  photo_url: string | null;
  bio: string;
  location: {
    city: string | null;
    country: string;
    coordinates: GeoPoint | null;
  };
  expertise: string[];
  social: {
    linkedin: string | null;
    twitter: string | null;
    github: string | null;
  };
}

interface AmbassadorPage {
  items: RawAmbassador[];
  page: number;
  limit: number;
  total: number;
}

function orUndefined(value: string | null): string | undefined {
  return value ?? undefined;
}

function mapAmbassador(raw: RawAmbassador): Ambassador | null {
  if (!raw.location.coordinates) return null;
  return {
    _id: raw._id,
    name: raw.name,
    photo_url: orUndefined(raw.photo_url),
    bio: raw.bio,
    location: {
      city: raw.location.city ?? "",
      country: raw.location.country,
      coordinates: raw.location.coordinates,
    },
    expertise: raw.expertise,
    social: {
      linkedin: orUndefined(raw.social.linkedin),
      twitter: orUndefined(raw.social.twitter),
      github: orUndefined(raw.social.github),
    },
  };
}

async function getJSON<T>(path: string, params: URLSearchParams): Promise<T> {
  const query = params.toString();
  const url = `${API_BASE_URL}${path}${query ? `?${query}` : ""}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request to ${path} failed: ${response.status} ${response.statusText}`);
  }
  return response.json() as Promise<T>;
}

function searchParams(filters: AppliedFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.skills.length) params.set("expertise", filters.skills.join(","));
  if (filters.countries.length) {
    params.set("country", filters.countries.join(","));
  }
  return params;
}

export async function searchAmbassadors(
  filters: AppliedFilters,
): Promise<Ambassador[]> {
  const base = searchParams(filters);

  const firstParams = new URLSearchParams(base);
  firstParams.set("page", "1");
  firstParams.set("limit", String(PAGE_LIMIT));
  const firstData = await getJSON<AmbassadorPage>("/search", firstParams);

  const collected: RawAmbassador[] = [...firstData.items];
  const totalPages = Math.min(
    Math.ceil(firstData.total / PAGE_LIMIT),
    MAX_PAGES,
  );

  if (totalPages > 1 && firstData.items.length > 0) {
    const pagePromises: Promise<AmbassadorPage>[] = [];
    for (let page = 2; page <= totalPages; page++) {
      const params = new URLSearchParams(base);
      params.set("page", String(page));
      params.set("limit", String(PAGE_LIMIT));
      pagePromises.push(getJSON<AmbassadorPage>("/search", params));
    }
    const pages = await Promise.all(pagePromises);
    for (const data of pages) {
      collected.push(...data.items);
    }
  }

  return collected
    .map(mapAmbassador)
    .filter((a): a is Ambassador => a !== null);
}

export interface NearbyParams {
  lat: number;
  lng: number;
  radiusKm?: number;
}

export async function fetchNearby({
  lat,
  lng,
  radiusKm = 100,
}: NearbyParams): Promise<Ambassador[]> {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    radius_km: String(radiusKm),
  });
  const data = await getJSON<RawAmbassador[]>("/nearby", params);
  return data.map(mapAmbassador).filter((a): a is Ambassador => a !== null);
}
