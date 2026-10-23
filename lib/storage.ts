import { CLIENT_CACHE_EPOCH } from "@/lib/cache-version";
import { omitChainShops } from "@/lib/chain-shops";
import {
  hasPlaceholderRecommendations,
  isPlaceholderLocalRoaster,
  isPlaceholderRecommendation,
  isPlaceholderTasteMatch,
} from "@/lib/placeholder-cache";
import type {
  AdventureId,
  BrewMethodId,
  City,
  FlavorId,
  MilkPreferenceId,
  CoffeeRecommendation,
  LocalDirectoryRoaster,
  LocalRoasterRecommendation,
  TasteMatch,
  TasteProfile,
} from "@/lib/types";

export const CITY_STORAGE_KEY = "coffee-finder-city";
export const FLAVOR_STORAGE_KEY = "coffee-finder-flavor";
export const BREW_METHOD_STORAGE_KEY = "coffee-finder-brew-method";
export const MILK_STORAGE_KEY = "coffee-finder-milk";
export const ADVENTURE_STORAGE_KEY = "coffee-finder-adventure";
export const TASTE_MATCH_STORAGE_KEY = "coffee-finder-taste-match";
export const RECOMMENDATIONS_STORAGE_KEY = "coffee-finder-recommendations";
export const LOCAL_ROASTERS_STORAGE_KEY = "coffee-finder-local-roasters";
export const DIRECTORY_STORAGE_KEY = "coffee-finder-directory";
export const STORAGE_EPOCH_KEY = "coffee-finder-storage-epoch";

function ensureStorageEpoch() {
  if (sessionStorage.getItem(STORAGE_EPOCH_KEY) === CLIENT_CACHE_EPOCH) {
    return;
  }
  clearMatchResults();
  sessionStorage.setItem(STORAGE_EPOCH_KEY, CLIENT_CACHE_EPOCH);
}

function resultsScopeKey(city: City | null, profile: TasteProfile | null) {
  if (!city || !profile) {
    return null;
  }
  return [
    city.id,
    city.latitude.toFixed(2),
    city.longitude.toFixed(2),
    profile.flavor,
    profile.brewMethod,
    profile.milk,
    profile.adventure,
  ].join(":");
}

function currentResultsScopeKey() {
  return resultsScopeKey(loadCity(), loadTasteProfile());
}

function isCurrentResultsScope(value: unknown) {
  const current = currentResultsScopeKey();
  return Boolean(current) && value === current;
}

export function clearMatchResults() {
  sessionStorage.removeItem(RECOMMENDATIONS_STORAGE_KEY);
  sessionStorage.removeItem(LOCAL_ROASTERS_STORAGE_KEY);
  sessionStorage.removeItem(DIRECTORY_STORAGE_KEY);
}

function cityScopeKey(city: City | null) {
  if (!city) {
    return null;
  }
  return [
    city.id,
    city.latitude.toFixed(2),
    city.longitude.toFixed(2),
  ].join(":");
}

function sameCity(left: City | null, right: City) {
  if (!left) {
    return false;
  }
  return (
    left.id === right.id &&
    left.latitude.toFixed(2) === right.latitude.toFixed(2) &&
    left.longitude.toFixed(2) === right.longitude.toFixed(2)
  );
}

export function loadCity(): City | null {
  const raw = sessionStorage.getItem(CITY_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const saved = JSON.parse(raw) as City;
    return saved?.label ? saved : null;
  } catch {
    sessionStorage.removeItem(CITY_STORAGE_KEY);
    return null;
  }
}

export function saveCity(city: City) {
  const previous = loadCity();
  sessionStorage.setItem(CITY_STORAGE_KEY, JSON.stringify(city));
  if (!sameCity(previous, city)) {
    clearMatchResults();
  }
}

export function loadFlavor(): FlavorId | null {
  const raw = sessionStorage.getItem(FLAVOR_STORAGE_KEY);
  if (
    raw === "fruity" ||
    raw === "balanced" ||
    raw === "bold" ||
    raw === "funky"
  ) {
    return raw;
  }
  return null;
}

export function saveFlavor(flavor: FlavorId) {
  sessionStorage.setItem(FLAVOR_STORAGE_KEY, flavor);
}

export function loadBrewMethod(): BrewMethodId | null {
  const raw = sessionStorage.getItem(BREW_METHOD_STORAGE_KEY);
  if (
    raw === "pourover" ||
    raw === "espresso" ||
    raw === "iced" ||
    raw === "unknown"
  ) {
    return raw;
  }
  return null;
}

export function saveBrewMethod(method: BrewMethodId) {
  sessionStorage.setItem(BREW_METHOD_STORAGE_KEY, method);
}

export function loadMilkPreference(): MilkPreferenceId | null {
  const raw = sessionStorage.getItem(MILK_STORAGE_KEY);
  if (raw === "yes" || raw === "no" || raw === "unsure") {
    return raw;
  }
  return null;
}

export function saveMilkPreference(preference: MilkPreferenceId) {
  sessionStorage.setItem(MILK_STORAGE_KEY, preference);
}

export function loadAdventure(): AdventureId | null {
  const raw = sessionStorage.getItem(ADVENTURE_STORAGE_KEY);
  if (raw === "scared" || raw === "curious" || raw === "yolo") {
    return raw;
  }
  return null;
}

export function saveAdventure(adventure: AdventureId) {
  sessionStorage.setItem(ADVENTURE_STORAGE_KEY, adventure);
}

export function loadTasteProfile(): TasteProfile | null {
  ensureStorageEpoch();
  const flavor = loadFlavor();
  const brewMethod = loadBrewMethod();
  const milk = loadMilkPreference();
  const adventure = loadAdventure();

  if (!flavor || !brewMethod || !milk || !adventure) {
    return null;
  }

  return { flavor, brewMethod, milk, adventure };
}

export function loadTasteMatch(): TasteMatch | null {
  ensureStorageEpoch();
  const raw = sessionStorage.getItem(TASTE_MATCH_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const saved = JSON.parse(raw) as TasteMatch;
    if (!saved?.summary || !saved.attributes || isPlaceholderTasteMatch(saved)) {
      sessionStorage.removeItem(TASTE_MATCH_STORAGE_KEY);
      return null;
    }
    return saved;
  } catch {
    sessionStorage.removeItem(TASTE_MATCH_STORAGE_KEY);
    return null;
  }
}

export function saveTasteMatch(match: TasteMatch) {
  if (isPlaceholderTasteMatch(match)) {
    return;
  }
  sessionStorage.setItem(TASTE_MATCH_STORAGE_KEY, JSON.stringify(match));
}

function isRecommendation(value: unknown): value is CoffeeRecommendation {
  if (!value || typeof value !== "object") {
    return false;
  }

  const rec = value as Partial<CoffeeRecommendation>;
  return (
    typeof rec.id === "string" &&
    typeof rec.roasterName === "string" &&
    typeof rec.productName === "string" &&
    typeof rec.description === "string" &&
    typeof rec.rationale === "string" &&
    typeof rec.buyUrl === "string" &&
    (rec.imageUrl === null || typeof rec.imageUrl === "string") &&
    (rec.roasterLocation === undefined ||
      rec.roasterLocation === null ||
      typeof rec.roasterLocation === "string") &&
    (rec.websiteUrl === undefined ||
      rec.websiteUrl === null ||
      typeof rec.websiteUrl === "string") &&
    (rec.source === "shopify" ||
      rec.source === "website" ||
      rec.source === "in_store")
  );
}

export function loadRecommendations(): CoffeeRecommendation[] | null {
  ensureStorageEpoch();
  const raw = sessionStorage.getItem(RECOMMENDATIONS_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const saved = JSON.parse(raw) as {
      recommendations?: unknown;
      scopeKey?: unknown;
    };
    if (!isCurrentResultsScope(saved?.scopeKey)) {
      sessionStorage.removeItem(RECOMMENDATIONS_STORAGE_KEY);
      return null;
    }
    const recommendations = saved.recommendations;
    if (!Array.isArray(recommendations) || recommendations.length === 0) {
      return null;
    }
    const valid = recommendations.filter(isRecommendation).map((rec) => ({
      ...rec,
      roasterLocation: rec.roasterLocation ?? null,
      websiteUrl: rec.websiteUrl ?? null,
    }));
    if (!valid.length || valid.some(isPlaceholderRecommendation)) {
      sessionStorage.removeItem(RECOMMENDATIONS_STORAGE_KEY);
      return null;
    }
    const independent = omitChainShops(valid, (rec) => rec.roasterName);
    if (!independent.length) {
      sessionStorage.removeItem(RECOMMENDATIONS_STORAGE_KEY);
      return null;
    }
    return independent;
  } catch {
    sessionStorage.removeItem(RECOMMENDATIONS_STORAGE_KEY);
    return null;
  }
}

export function saveRecommendations(recommendations: CoffeeRecommendation[]) {
  if (hasPlaceholderRecommendations(recommendations)) {
    return;
  }
  const scopeKey = currentResultsScopeKey();
  if (!scopeKey) {
    return;
  }
  ensureStorageEpoch();
  sessionStorage.setItem(
    RECOMMENDATIONS_STORAGE_KEY,
    JSON.stringify({ scopeKey, recommendations }),
  );
}

function isLocalRoaster(
  value: unknown,
): value is LocalRoasterRecommendation {
  if (!value || typeof value !== "object") {
    return false;
  }

  const roaster = value as Partial<LocalRoasterRecommendation>;
  return (
    typeof roaster.id === "string" &&
    typeof roaster.roasterName === "string" &&
    typeof roaster.description === "string" &&
    typeof roaster.rationale === "string" &&
    (roaster.location === undefined ||
      roaster.location === null ||
      typeof roaster.location === "string") &&
    (roaster.imageUrl === undefined ||
      roaster.imageUrl === null ||
      typeof roaster.imageUrl === "string") &&
    (roaster.websiteUrl === undefined ||
      roaster.websiteUrl === null ||
      typeof roaster.websiteUrl === "string")
  );
}

export function loadLocalRoasters(): LocalRoasterRecommendation[] | null {
  ensureStorageEpoch();
  const raw = sessionStorage.getItem(LOCAL_ROASTERS_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const saved = JSON.parse(raw) as {
      localRoasters?: unknown;
      scopeKey?: unknown;
    };
    if (!isCurrentResultsScope(saved?.scopeKey)) {
      sessionStorage.removeItem(LOCAL_ROASTERS_STORAGE_KEY);
      return null;
    }
    const localRoasters = saved.localRoasters;
    if (!Array.isArray(localRoasters)) {
      return null;
    }
    const valid = localRoasters.filter(isLocalRoaster).map((roaster) => ({
      ...roaster,
      location: roaster.location ?? null,
      imageUrl: roaster.imageUrl ?? null,
      websiteUrl: roaster.websiteUrl ?? null,
    }));
    if (valid.some(isPlaceholderLocalRoaster)) {
      sessionStorage.removeItem(LOCAL_ROASTERS_STORAGE_KEY);
      return [];
    }
    return omitChainShops(valid, (roaster) => roaster.roasterName);
  } catch {
    sessionStorage.removeItem(LOCAL_ROASTERS_STORAGE_KEY);
    return null;
  }
}

export function saveLocalRoasters(localRoasters: LocalRoasterRecommendation[]) {
  if (localRoasters.some(isPlaceholderLocalRoaster)) {
    return;
  }
  const scopeKey = currentResultsScopeKey();
  if (!scopeKey) {
    return;
  }
  ensureStorageEpoch();
  sessionStorage.setItem(
    LOCAL_ROASTERS_STORAGE_KEY,
    JSON.stringify({ scopeKey, localRoasters }),
  );
}

function isDirectoryRoaster(value: unknown): value is LocalDirectoryRoaster {
  if (!value || typeof value !== "object") {
    return false;
  }
  const roaster = value as Partial<LocalDirectoryRoaster>;
  return (
    typeof roaster.id === "string" &&
    typeof roaster.roasterName === "string" &&
    Array.isArray(roaster.bags) &&
    roaster.bags.every(isRecommendation) &&
    (roaster.location === undefined ||
      roaster.location === null ||
      typeof roaster.location === "string") &&
    (roaster.websiteUrl === undefined ||
      roaster.websiteUrl === null ||
      typeof roaster.websiteUrl === "string") &&
    (roaster.distanceMiles === undefined ||
      roaster.distanceMiles === null ||
      typeof roaster.distanceMiles === "number") &&
    (roaster.latitude === undefined ||
      roaster.latitude === null ||
      typeof roaster.latitude === "number") &&
    (roaster.longitude === undefined ||
      roaster.longitude === null ||
      typeof roaster.longitude === "number")
  );
}

export function loadDirectory(): LocalDirectoryRoaster[] | null {
  ensureStorageEpoch();
  const raw = sessionStorage.getItem(DIRECTORY_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const saved = JSON.parse(raw) as {
      roasters?: unknown;
      scopeKey?: unknown;
    };
    if (saved?.scopeKey !== cityScopeKey(loadCity())) {
      sessionStorage.removeItem(DIRECTORY_STORAGE_KEY);
      return null;
    }
    const roasters = saved.roasters;
    if (!Array.isArray(roasters) || roasters.length === 0) {
      return null;
    }
    const valid = roasters.filter(isDirectoryRoaster).map((roaster) => ({
      ...roaster,
      location: roaster.location ?? null,
      websiteUrl: roaster.websiteUrl ?? null,
      distanceMiles: roaster.distanceMiles ?? null,
      latitude: roaster.latitude ?? null,
      longitude: roaster.longitude ?? null,
      bags: roaster.bags.map((bag) => ({
        ...bag,
        roasterLocation: bag.roasterLocation ?? null,
        websiteUrl: bag.websiteUrl ?? null,
      })),
    }));
    if (
      !valid.length ||
      valid.some((roaster) =>
        roaster.bags.some(isPlaceholderRecommendation),
      )
    ) {
      sessionStorage.removeItem(DIRECTORY_STORAGE_KEY);
      return null;
    }
    const withBags = omitChainShops(valid, (roaster) => roaster.roasterName)
      .filter((roaster) => roaster.bags.length > 0);
    if (!withBags.length) {
      sessionStorage.removeItem(DIRECTORY_STORAGE_KEY);
      return null;
    }
    return withBags;
  } catch {
    sessionStorage.removeItem(DIRECTORY_STORAGE_KEY);
    return null;
  }
}

export function saveDirectory(roasters: LocalDirectoryRoaster[]) {
  const scopeKey = cityScopeKey(loadCity());
  if (!scopeKey || roasters.length === 0) {
    return;
  }
  if (
    roasters.some((roaster) =>
      roaster.bags.some(isPlaceholderRecommendation),
    )
  ) {
    return;
  }
  ensureStorageEpoch();
  sessionStorage.setItem(
    DIRECTORY_STORAGE_KEY,
    JSON.stringify({ scopeKey, roasters }),
  );
}
