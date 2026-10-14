import {
  peekSwr,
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

export const MATCH_CACHE_VERSION = "v1";

export const CITY_ROASTER_SOFT_MS = 7 * 24 * 60 * 60 * 1000;
export const CITY_ROASTER_HARD_MS = 30 * 24 * 60 * 60 * 1000;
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
  return (
    !!result.match &&
    Array.isArray(result.recommendations) &&
    result.recommendations.length > 0 &&
    Array.isArray(result.localRoasters)
  );
}

export async function peekMatchResult(city: City, profile: TasteProfile) {
  const hit = await peekSwr<CachedMatchResult>(
    matchResultCacheKey(city, profile),
    MATCH_RESULT_SOFT_MS,
    MATCH_RESULT_HARD_MS,
  );
  if (
    (hit.status === "fresh" || hit.status === "stale") &&
    isCachedMatch(hit.value)
  ) {
    return { status: hit.status, value: hit.value };
  }
  return { status: hit.status as SwrStatus, value: null };
}

export async function writeMatchResult(
  city: City,
  profile: TasteProfile,
  result: CachedMatchResult,
) {
  if (!isCachedMatch(result)) {
    return;
  }
  await writeSwr(matchResultCacheKey(city, profile), result);
}

export { scheduleBackground };
