import { AVAILABLE_CITIES } from "@/lib/available-cities";
import type { City } from "@/lib/types";

export const SITE_URL = "https://www.bunnybeanz.com";

export interface CityPage {
  slug: string;
  cityId: string;
  displayName: string;
}

/** Cities with a public, searchable page. Every city in AVAILABLE_CITIES needs one. */
export const CITY_PAGES: CityPage[] = [
  {
    slug: "los-angeles",
    cityId: "R:207359",
    displayName: "Los Angeles",
  },
  {
    slug: "san-francisco",
    cityId: "R:111968",
    displayName: "San Francisco",
  },
  {
    slug: "new-york",
    cityId: "R:175905",
    displayName: "New York City",
  },
];

export function cityPageBySlug(slug: string) {
  const page = CITY_PAGES.find((entry) => entry.slug === slug);
  const city = AVAILABLE_CITIES.find(
    (option) => option.city.id === page?.cityId,
  )?.city;
  return page && city ? { page, city } : null;
}

/** Where "see all local roasters" goes. Home, if no city has been picked. */
export function directoryPath(city: City | null) {
  const page = CITY_PAGES.find((entry) => entry.cityId === city?.id);
  return page ? `/${page.slug}` : "/";
}
