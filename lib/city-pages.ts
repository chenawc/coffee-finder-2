import { AVAILABLE_CITIES } from "@/lib/available-cities";
import type { City } from "@/lib/types";

export const SITE_URL = "https://www.bunnybeanz.com";

export interface CityPage {
  slug: string;
  cityId: string;
  displayName: string;
}

/** Cities with a public, searchable page. Add an entry to launch another one. */
export const CITY_PAGES: CityPage[] = [
  {
    slug: "los-angeles",
    cityId: "R:207359",
    displayName: "Los Angeles",
  },
];

export function cityPageBySlug(slug: string) {
  const page = CITY_PAGES.find((entry) => entry.slug === slug);
  const city = AVAILABLE_CITIES.find(
    (option) => option.city.id === page?.cityId,
  )?.city;
  return page && city ? { page, city } : null;
}

export function cityPagePath(city: City | null) {
  const page = CITY_PAGES.find((entry) => entry.cityId === city?.id);
  return page ? `/${page.slug}` : null;
}

/** Where "see all local roasters" goes: the city page once that city has one. */
export function directoryPath(city: City | null) {
  return cityPagePath(city) ?? "/explore/roasters";
}
