import { loadCityRoasterDirectory } from "@/lib/local-directory";
import {
  ALL_AREAS_ID,
  metroAreaOptions,
  roasterInMetroArea,
} from "@/lib/metro-areas";
import { bagsFromSameSeller } from "@/lib/seller-match";
import type { City, LocalDirectoryRoaster } from "@/lib/types";

const LOAD_TIMEOUT_MS = 10_000;
const MAX_DESCRIPTION_LENGTH = 220;

const HIDDEN_BAG_PATTERNS = [
  /\bsubscriptions?\b/i,
  /\bwholesale\b/i,
  /\bunroasted\b/i,
  /\bgreen (coffee|beans?)\b/i,
  // "Las Lomas Washed - Green", but not "Holiday Blend - Green Box".
  /[-–—(]\s*green\)?\s*$/i,
  /\bgift cards?\b/i,
  /\bbuild your own\b/i,
];

export interface CityPageArea {
  id: string;
  label: string;
  roasters: LocalDirectoryRoaster[];
}

function isHiddenBag(productName: string) {
  return HIDDEN_BAG_PATTERNS.some((pattern) => pattern.test(productName));
}

function shortDescription(value: string) {
  if (value.length <= MAX_DESCRIPTION_LENGTH) {
    return value;
  }
  const cut = value.slice(0, MAX_DESCRIPTION_LENGTH);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

function forCityPage(roasters: LocalDirectoryRoaster[]) {
  return roasters.flatMap((roaster) => {
    const bags = bagsFromSameSeller(roaster.roasterName, roaster.bags)
      .filter((bag) => !isHiddenBag(bag.productName))
      .map((bag) => ({
        ...bag,
        description: shortDescription(bag.description),
      }));
    // Distance is from the city center, which means little to a searcher.
    return bags.length > 0 ? [{ ...roaster, distanceMiles: null, bags }] : [];
  });
}

async function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("city page roasters not ready yet")),
      LOAD_TIMEOUT_MS,
    );
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Roasters grouped by neighborhood. Throws when there is nothing to show, so
 * search engines see a temporary error rather than an empty page. A load that
 * outlasts the timeout keeps going and fills the cache for the next visit.
 */
export async function loadCityPageAreas(city: City): Promise<CityPageArea[]> {
  const roasters = forCityPage(
    await withTimeout(loadCityRoasterDirectory({ city })),
  );
  if (roasters.length === 0) {
    throw new Error(`no roasters to show for ${city.label}`);
  }

  return metroAreaOptions(roasters, city)
    .filter((area) => area.id !== ALL_AREAS_ID)
    .map((area) => ({
      ...area,
      roasters: roasters.filter((roaster) =>
        roasterInMetroArea(roaster, city, area.id),
      ),
    }));
}
