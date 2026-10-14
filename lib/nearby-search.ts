import { suggestCityRoastersWithGemini } from "@/lib/gemini-city-roasters";
import { NEARBY_RADIUS_MILES } from "@/lib/geo";
import {
  addSuggestedRoasters,
  findNearbyRoasters,
  type LocalRoaster,
} from "@/lib/local-roasters";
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
} from "@/lib/shopify-catalog";
import type { City, TasteProfile } from "@/lib/types";

async function bagsFromNearbyRoasters({
  city,
  profile,
  roasters,
  debug,
}: {
  city: City;
  profile: TasteProfile;
  roasters: LocalRoaster[];
  debug: MatchDebug;
}) {
  const raw = await searchShopifyForProfile({
    city,
    profile,
    localRoasters: roasters.map((roaster) => roaster.name),
    includeProfileQueries: false,
    includeLocalQueries: true,
    debug,
  });

  const nearby = keepNearbyCandidates(raw, roasters);
  debugNote(
    debug,
    "nearby filter",
    `${raw.length} catalog bags → ${nearby.length} matching a nearby/suggested name`,
  );
  return nearby;
}

export async function findNearbyCoffeeOptions({
  city,
  profile,
  debug = [],
  onProgress,
}: {
  city: City;
  profile: TasteProfile;
  debug?: MatchDebug;
  onProgress?: (step: MatchProgressId) => void | Promise<void>;
}) {
  const radiusMiles = NEARBY_RADIUS_MILES;
  await onProgress?.("map");
  const mappedPromise = findNearbyRoasters(city, radiusMiles, debug);
  const suggestionsPromise = suggestCityRoastersWithGemini(city, debug);
  const mapped = await mappedPromise;
  await onProgress?.("shops");
  const suggestions = await suggestionsPromise;
  const roasters = addSuggestedRoasters(
    mapped,
    suggestions,
    city,
    radiusMiles,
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
  await onProgress?.("bags");
  const candidates = await bagsFromNearbyRoasters({
    city,
    profile,
    roasters,
    debug,
  });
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
