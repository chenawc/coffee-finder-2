import { isChainShop, omitChainShops } from "@/lib/chain-shops";
import type { LocalRoaster } from "@/lib/local-roasters";
import type { CatalogCandidate } from "@/lib/shopify-catalog";
import { MATCH_CACHE_VERSION } from "@/lib/cache-version";
import {
  hasPlaceholderRecommendations,
  isPlaceholderLocalRoaster,
  isPlaceholderRecommendation,
  isPlaceholderShopName,
  isPlaceholderTasteMatch,
} from "@/lib/placeholder-cache";
import {
  evictSwr,
  peekSwr,
  readThroughSwr,
  scheduleBackground,
  writeSwr,
  type SwrStatus,
} from "@/lib/swr-cache";
import type {
  City,
  CoffeeRecommendation,
  LocalRoasterRecommendation,
  TasteMatch,
  TasteProfile,
} from "@/lib/types";

export { MATCH_CACHE_VERSION };

export const CITY_ROASTER_SOFT_MS = 30 * 24 * 60 * 60 * 1000;
export const CITY_ROASTER_HARD_MS = 60 * 24 * 60 * 60 * 1000;
export const MATCH_RESULT_SOFT_MS = CITY_ROASTER_SOFT_MS;
export const MATCH_RESULT_HARD_MS = CITY_ROASTER_HARD_MS;

export interface CachedMatchResult {
  match: TasteMatch;
  recommendations: CoffeeRecommendation[];
  localRoasters: LocalRoasterRecommendation[];
}

function cityCacheId(city: City) {
  return [
    city.country.trim().toLowerCase(),
    city.name.trim().toLowerCase(),
    city.latitude.toFixed(2),
    city.longitude.toFixed(2),
  ].join(":");
}

export function cityRoasterCacheKey(city: City) {
  return `${MATCH_CACHE_VERSION}:city50:${cityCacheId(city)}`;
}

export function mapShopsCacheKey(city: City) {
  return `${MATCH_CACHE_VERSION}:shops:${cityCacheId(city)}`;
}

export function catalogBagsCacheKey(city: City) {
  return `${MATCH_CACHE_VERSION}:catalog:${cityCacheId(city)}`;
}

export function nearbyWorkKey(city: City) {
  return `${MATCH_CACHE_VERSION}:nearby:${cityCacheId(city)}`;
}

export interface CachedCatalogBags {
  queriedNames: string[];
  candidates: CatalogCandidate[];
}

export function matchResultCacheKey(city: City, profile: TasteProfile) {
  return [
    MATCH_CACHE_VERSION,
    "match",
    cityCacheId(city),
    profile.flavor,
    profile.brewMethod,
    profile.milk,
    profile.adventure,
  ].join(":");
}

export function isCachedMatch(value: unknown): value is CachedMatchResult {
  if (!value || typeof value !== "object") {
    return false;
  }
  const result = value as Partial<CachedMatchResult>;
  if (
    !result.match ||
    typeof result.match.summary !== "string" ||
    !result.match.summary.trim() ||
    isPlaceholderTasteMatch(result.match) ||
    !Array.isArray(result.recommendations) ||
    result.recommendations.length === 0 ||
    !Array.isArray(result.localRoasters)
  ) {
    return false;
  }

  return (
    !hasPlaceholderRecommendations(result.recommendations) &&
    !result.localRoasters.some(isPlaceholderLocalRoaster)
  );
}

function withoutChainShops(result: CachedMatchResult): CachedMatchResult {
  return {
    ...result,
    recommendations: omitChainShops(
      result.recommendations,
      (rec) => rec.roasterName,
    ),
    localRoasters: omitChainShops(
      result.localRoasters,
      (roaster) => roaster.roasterName,
    ),
  };
}

export async function peekMatchResult(city: City, profile: TasteProfile) {
  const hit = await peekSwr<CachedMatchResult>(
    matchResultCacheKey(city, profile),
    MATCH_RESULT_SOFT_MS,
    MATCH_RESULT_HARD_MS,
  );
  if (hit.status === "fresh" || hit.status === "stale") {
    const stripped =
      hit.value && isCachedMatch(hit.value)
        ? withoutChainShops(hit.value)
        : null;
    if (stripped && isCachedMatch(stripped)) {
      return { status: hit.status, value: stripped };
    }
  }
  if (hit.status === "fresh" || hit.status === "stale") {
    await evictSwr(matchResultCacheKey(city, profile));
  }
  return { status: hit.status as SwrStatus, value: null };
}

export async function writeMatchResult(
  city: City,
  profile: TasteProfile,
  result: CachedMatchResult,
) {
  const stripped = withoutChainShops(result);
  if (!isCachedMatch(stripped)) {
    return;
  }
  await writeSwr(matchResultCacheKey(city, profile), stripped);
}

export async function evictCityInventory(city: City) {
  await Promise.all([
    evictSwr(mapShopsCacheKey(city)),
    evictSwr(catalogBagsCacheKey(city)),
    evictSwr(nearbyWorkKey(city)),
    evictSwr(cityRoasterCacheKey(city)),
  ]);
}

export async function evictMatchResult(city: City, profile: TasteProfile) {
  await evictSwr(matchResultCacheKey(city, profile));
}

export { scheduleBackground };

function isMapShops(value: unknown): value is LocalRoaster[] {
  return (
    Array.isArray(value) &&
    value.some(
      (row) =>
        row &&
        typeof row === "object" &&
        typeof (row as LocalRoaster).name === "string" &&
        typeof (row as LocalRoaster).latitude === "number" &&
        typeof (row as LocalRoaster).longitude === "number",
    )
  );
}

function isCachedCatalog(value: unknown): value is CachedCatalogBags {
  if (!value || typeof value !== "object") {
    return false;
  }
  const cached = value as Partial<CachedCatalogBags>;
  return (
    Array.isArray(cached.queriedNames) && Array.isArray(cached.candidates)
  );
}

export async function readMapShopsCache(
  city: City,
  load: () => Promise<LocalRoaster[]>,
) {
  const { value, status } = await readThroughSwr({
    key: mapShopsCacheKey(city),
    softMs: CITY_ROASTER_SOFT_MS,
    hardMs: CITY_ROASTER_HARD_MS,
    load,
    isReusable: (shops) => shops.length > 0,
  });
  if (!isMapShops(value)) {
    return { shops: [] as LocalRoaster[], status };
  }
  return {
    shops: omitChainShops(value, (roaster) => roaster.name),
    status,
  };
}

export async function readCatalogBagsCache(city: City) {
  const hit = await peekSwr<CachedCatalogBags>(
    catalogBagsCacheKey(city),
    CITY_ROASTER_SOFT_MS,
    CITY_ROASTER_HARD_MS,
  );
  if (
    (hit.status === "fresh" || hit.status === "stale") &&
    isCachedCatalog(hit.value)
  ) {
    return {
      queriedNames: hit.value.queriedNames.filter(
        (name) => !isPlaceholderShopName(name) && !isChainShop(name),
      ),
      candidates: hit.value.candidates.filter(
        (candidate) =>
          !isPlaceholderRecommendation(candidate) &&
          !isChainShop(candidate.roasterName),
      ),
    };
  }
  return { queriedNames: [] as string[], candidates: [] as CatalogCandidate[] };
}

export async function writeCatalogBagsCache(
  city: City,
  value: CachedCatalogBags,
) {
  const queriedNames = value.queriedNames.filter(
    (name) => !isPlaceholderShopName(name) && !isChainShop(name),
  );
  const candidates = value.candidates.filter(
    (candidate) =>
      !isPlaceholderRecommendation(candidate) &&
      !isChainShop(candidate.roasterName),
  );
  if (queriedNames.length === 0 && candidates.length === 0) {
    return;
  }
  await writeSwr(catalogBagsCacheKey(city), { queriedNames, candidates });
}
