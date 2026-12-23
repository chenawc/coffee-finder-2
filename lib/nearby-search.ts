import { omitChainShops } from "@/lib/chain-shops";
import { suggestCityRoastersWithGemini } from "@/lib/gemini-city-roasters";
import { NEARBY_RADIUS_MILES } from "@/lib/geo";
import {
  addSuggestedRoasters,
  findNearbyRoasters,
  type LocalRoaster,
} from "@/lib/local-roasters";
import {
  nearbyWorkKey,
  readCatalogBagsCache,
  readMapShopsCache,
  writeCatalogBagsCache,
} from "@/lib/match-cache";
import {
  debugNote,
  logMatchSection,
  type MatchDebug,
} from "@/lib/match-debug";
import type { MatchProgressId } from "@/lib/match-progress";
import { namesSimilar } from "@/lib/roaster-location";
import {
  keepNearbyCandidates,
  searchShopifyForProfile,
  uniqueCandidates,
  type CatalogCandidate,
} from "@/lib/shopify-catalog";
import { loadOnce } from "@/lib/swr-cache";
import type { City, TasteProfile } from "@/lib/types";

function alreadyQueried(name: string, queried: string[]) {
  return queried.some(
    (entry) =>
      entry.trim().toLowerCase() === name.trim().toLowerCase() ||
      namesSimilar(entry, name),
  );
}

async function bagsForRoasters({
  city,
  profile,
  roasters,
  debug,
  refresh = false,
}: {
  city: City;
  profile?: TasteProfile | null;
  roasters: LocalRoaster[];
  debug: MatchDebug;
  refresh?: boolean;
}) {
  const saved = await readCatalogBagsCache(city);
  const cached = refresh ? { queriedNames: [], candidates: [] } : saved;
  const missing = roasters.filter(
    (roaster) => !alreadyQueried(roaster.name, cached.queriedNames),
  );

  let candidates = cached.candidates;
  if (missing.length > 0) {
    const fresh = await searchShopifyForProfile({
      city,
      profile,
      localRoasters: missing.map((roaster) => roaster.name),
      includeProfileQueries: false,
      includeLocalQueries: true,
      debug,
    });
    if (refresh && fresh.length === 0 && saved.candidates.length > 0) {
      console.log(`[cache] kept saved bags for ${city.label} (refresh found none)`);
      return keepNearbyCandidates(saved.candidates, roasters);
    }
    candidates = uniqueCandidates([...cached.candidates, ...fresh]);
    await writeCatalogBagsCache(city, {
      queriedNames: [
        ...cached.queriedNames,
        ...missing.map((roaster) => roaster.name),
      ],
      candidates,
    });
  } else {
    debugNote(
      debug,
      "shopify catalog",
      `cache hit · ${cached.candidates.length} bags, ${cached.queriedNames.length} shops queried`,
    );
  }

  const nearby = keepNearbyCandidates(candidates, roasters);
  debugNote(
    debug,
    "nearby filter",
    `${candidates.length} catalog bags → ${nearby.length} matching a nearby/suggested name`,
  );
  return nearby;
}

async function loadNearbyCoffeeOptions({
  city,
  profile,
  debug,
  onProgress,
  refresh,
}: {
  city: City;
  profile?: TasteProfile | null;
  debug: MatchDebug;
  onProgress?: (step: MatchProgressId) => void | Promise<void>;
  refresh: boolean;
}) {
  const radiusMiles = NEARBY_RADIUS_MILES;
  await onProgress?.("map");
  const suggestionsPromise = suggestCityRoastersWithGemini(city, debug, refresh);
  const { shops: mappedShops, status: shopStatus } = await readMapShopsCache(
    city,
    () => findNearbyRoasters(city, radiusMiles, debug),
    refresh,
  );
  const mapped = omitChainShops(mappedShops, (roaster) => roaster.name);
  debugNote(debug, "map shops cache", `${shopStatus} · ${mapped.length} shops`);

  await onProgress?.("bags");
  // A refresh waits for the full roaster list so it replaces the saved bags once.
  let candidates = refresh
    ? []
    : await bagsForRoasters({ city, profile, roasters: mapped, debug });

  await onProgress?.("shops");
  const suggestions = await suggestionsPromise;
  const roasters = omitChainShops(
    addSuggestedRoasters(mapped, suggestions, city, radiusMiles),
    (roaster) => roaster.name,
  );
  debugNote(
    debug,
    "roaster list",
    `${mapped.length} map + ${suggestions.length} gemini → ${roasters.length} merged`,
  );
  logMatchSection(
    `photon/overpass roasters (${city.label})`,
    mapped.map(
      (roaster) =>
        `${roaster.name}${roaster.location ? ` — ${roaster.location}` : ""} (${roaster.distanceMiles.toFixed(1)} mi)`,
    ),
  );
  logMatchSection(
    `gemini city roasters (${city.label})`,
    suggestions.map(
      (suggestion) =>
        `${suggestion.name}${suggestion.neighborhood ? ` — ${suggestion.neighborhood}` : ""}`,
    ),
  );

  if (refresh || roasters.length > mapped.length) {
    candidates = await bagsForRoasters({
      city,
      profile,
      roasters,
      debug,
      refresh,
    });
  }

  logMatchSection(
    "roaster/bag combos (shopify catalog, nearby-matched)",
    candidates.map(
      (candidate) => `${candidate.roasterName} — ${candidate.productName}`,
    ),
  );
  logMatchSection(
    "roasters with no catalog bags",
    roasters
      .filter(
        (roaster) =>
          !candidates.some((candidate) =>
            namesSimilar(candidate.roasterName, roaster.name),
          ),
      )
      .map(
        (roaster) =>
          `${roaster.name}${roaster.location ? ` — ${roaster.location}` : ""}`,
      ),
  );

  return { radiusMiles, roasters, candidates };
}

export async function findNearbyCoffeeOptions({
  city,
  profile,
  debug = [],
  onProgress,
  refresh = false,
}: {
  city: City;
  profile?: TasteProfile | null;
  debug?: MatchDebug;
  onProgress?: (step: MatchProgressId) => void | Promise<void>;
  /** Refetch everything, replacing saved data only when the new data is usable. */
  refresh?: boolean;
}): Promise<{
  radiusMiles: number;
  roasters: LocalRoaster[];
  candidates: CatalogCandidate[];
}> {
  const key = nearbyWorkKey(city);
  return loadOnce(refresh ? `${key}:refresh` : key, () =>
    loadNearbyCoffeeOptions({ city, profile, debug, onProgress, refresh }),
  );
}
