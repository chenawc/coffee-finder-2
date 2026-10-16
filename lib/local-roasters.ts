import { isChainShop } from "@/lib/chain-shops";
import type { CityRoasterSuggestion } from "@/lib/gemini-city-roasters";
import {
  boundingBox,
  haversineMiles,
  milesToMeters,
  NEARBY_RADIUS_MILES,
  PHOTON_TIMEOUT_MS,
} from "@/lib/geo";
import {
  formatRoasterLocation,
  namesLooselySimilar,
} from "@/lib/roaster-location";
import {
  debugNote,
  formatCause,
  type MatchDebug,
} from "@/lib/match-debug";
import type { City } from "@/lib/types";

export interface LocalRoaster {
  name: string;
  location: string | null;
  latitude: number;
  longitude: number;
  distanceMiles: number;
  websiteUrl: string | null;
  imageUrl: string | null;
}

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    name?: string;
    osm_value?: string;
    locality?: string;
    district?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

interface OverpassElement {
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

const OVERPASS_URLS = [
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass-api.de/api/interpreter",
];

function originOf(city: City) {
  return { latitude: city.latitude, longitude: city.longitude };
}

function uniqueByName(roasters: LocalRoaster[]) {
  const byKey = new Map<string, LocalRoaster>();

  for (const roaster of roasters.sort(
    (left, right) => left.distanceMiles - right.distanceMiles,
  )) {
    const key = roaster.name.toLowerCase();
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, roaster);
      continue;
    }
    byKey.set(key, {
      ...existing,
      location: existing.location || roaster.location,
      websiteUrl: existing.websiteUrl || roaster.websiteUrl,
      imageUrl: existing.imageUrl || roaster.imageUrl,
    });
  }

  return [...byKey.values()].sort(
    (left, right) => left.distanceMiles - right.distanceMiles,
  );
}

export function addSuggestedRoasters(
  mapped: LocalRoaster[],
  suggestions: CityRoasterSuggestion[],
  city: City,
  radiusMiles: number,
): LocalRoaster[] {
  const extras = suggestions.flatMap((suggestion) => {
    if (
      isChainShop(suggestion.name) ||
      mapped.some((roaster) =>
        namesLooselySimilar(roaster.name, suggestion.name),
      )
    ) {
      return [];
    }

    return [
      {
        name: suggestion.name,
        location: suggestion.neighborhood || city.name,
        latitude: city.latitude,
        longitude: city.longitude,
        distanceMiles: radiusMiles,
        websiteUrl: null,
        imageUrl: null,
      } satisfies LocalRoaster,
    ];
  });

  return uniqueByName([...mapped, ...extras]);
}

function firstTag(tags: Record<string, string> | undefined, keys: string[]) {
  for (const key of keys) {
    const value = tags?.[key]?.trim();
    if (value) {
      return value;
    }
  }
  return null;
}

export function sanitizeHttpUrl(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(/^[a-z]+:\/\//i.test(value) ? value : `https://${value}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    const host = url.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host === "0.0.0.0" ||
      host === "127.0.0.1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

function wikimediaFileUrl(value: string) {
  const file = value.replace(/^File:/i, "").trim();
  if (!file) {
    return null;
  }
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=640`;
}

function websiteFromTags(tags: Record<string, string> | undefined) {
  return sanitizeHttpUrl(
    firstTag(tags, ["website", "contact:website", "website:en"]),
  );
}

function imageFromTags(tags: Record<string, string> | undefined) {
  const image = firstTag(tags, ["image", "image:0"]);
  const httpImage = sanitizeHttpUrl(image);
  if (httpImage) {
    return httpImage;
  }
  const commons = firstTag(tags, ["wikimedia_commons"]);
  return commons ? wikimediaFileUrl(commons) : null;
}

function withinRadius(
  city: City,
  latitude: number,
  longitude: number,
  radiusMiles: number,
) {
  const distanceMiles = haversineMiles(originOf(city), {
    latitude,
    longitude,
  });
  if (distanceMiles > radiusMiles) {
    return null;
  }
  return distanceMiles;
}

async function findRoastersFromOverpass(city: City, radiusMiles: number) {
  const radiusMeters = Math.round(milesToMeters(radiusMiles));
  const query = `[out:json][timeout:12];
(
  nwr["craft"="coffee_roaster"](around:${radiusMeters},${city.latitude},${city.longitude});
  nwr["shop"="coffee"]["name"~"[Rr]oaster"](around:${radiusMeters},${city.latitude},${city.longitude});
  nwr["amenity"="cafe"]["name"~"[Rr]oaster"](around:${radiusMeters},${city.latitude},${city.longitude});
);
out center tags;`;

  let data: OverpassResponse | null = null;
  let lastError: Error | null = null;

  for (const endpoint of OVERPASS_URLS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          "User-Agent": "coffee-finder/0.1 (nearby roaster search)",
        },
        body: new URLSearchParams({ data: query }),
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        lastError = new Error(`HTTP ${response.status} from ${endpoint}`);
        continue;
      }
      data = (await response.json()) as OverpassResponse;
      break;
    } catch (cause) {
      lastError = cause instanceof Error ? cause : new Error(String(cause));
    }
  }

  if (!data) {
    throw lastError ?? new Error("Overpass roaster search failed");
  }
  const roasters: LocalRoaster[] = [];

  for (const element of data.elements ?? []) {
    const name = element.tags?.name?.trim();
    const latitude = element.lat ?? element.center?.lat;
    const longitude = element.lon ?? element.center?.lon;
    if (!name || latitude == null || longitude == null) {
      continue;
    }
    const distanceMiles = withinRadius(city, latitude, longitude, radiusMiles);
    if (distanceMiles == null) {
      continue;
    }

    roasters.push({
      name,
      location: formatRoasterLocation({
        locality: element.tags?.["addr:suburb"] || element.tags?.["addr:neighbourhood"],
        district: element.tags?.["addr:district"],
        city: element.tags?.["addr:city"],
        state: element.tags?.["addr:state"],
      }),
      latitude,
      longitude,
      distanceMiles,
      websiteUrl: websiteFromTags(element.tags),
      imageUrl: imageFromTags(element.tags),
    });
  }

  return roasters;
}

async function photonSearch(city: City, radiusMiles: number, query: string) {
  try {
    const box = boundingBox(originOf(city), radiusMiles);
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", query);
    url.searchParams.set("lat", String(city.latitude));
    url.searchParams.set("lon", String(city.longitude));
    url.searchParams.set("limit", "100");
    url.searchParams.set("lang", "en");
    url.searchParams.set(
      "bbox",
      `${box.minLon},${box.minLat},${box.maxLon},${box.maxLat}`,
    );

    const response = await fetch(url, {
      headers: {
        "User-Agent": "coffee-finder/0.1 (nearby roaster search)",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(PHOTON_TIMEOUT_MS),
    });

    if (!response.ok) {
      return { roasters: [] as LocalRoaster[], error: `HTTP ${response.status}` };
    }

    const data = (await response.json()) as PhotonResponse;
    const roasters: LocalRoaster[] = [];

    for (const feature of data.features ?? []) {
      const name = feature.properties?.name?.trim();
      const coordinates = feature.geometry?.coordinates;
      if (!name || !coordinates || coordinates.length < 2) {
        continue;
      }
      const [longitude, latitude] = coordinates;
      const distanceMiles = withinRadius(city, latitude, longitude, radiusMiles);
      if (distanceMiles == null) {
        continue;
      }

      roasters.push({
        name,
        location: feature.properties
          ? formatRoasterLocation(feature.properties)
          : null,
        latitude,
        longitude,
        distanceMiles,
        websiteUrl: null,
        imageUrl: null,
      });
    }

    return { roasters, error: null as string | null };
  } catch (cause) {
    return { roasters: [] as LocalRoaster[], error: formatCause(cause) };
  }
}

function photonRoasterQueries(cityName: string) {
  return [
    `coffee roaster ${cityName}`,
    "coffee roaster",
    "specialty coffee roaster",
    `coffee roastery ${cityName}`,
  ];
}

async function findRoastersFromPhoton(city: City, radiusMiles: number) {
  const queries = photonRoasterQueries(city.name);
  const batches = await Promise.all(
    queries.map((query) => photonSearch(city, radiusMiles, query)),
  );
  const roasters = batches.flatMap((batch) => batch.roasters);
  const errors = [
    ...new Set(
      batches
        .map((batch) => batch.error)
        .filter((error): error is string => Boolean(error)),
    ),
  ];
  return { roasters, errors };
}

export async function findNearbyRoasters(
  city: City,
  radiusMiles: number,
  debug?: MatchDebug,
) {
  const photon = findRoastersFromPhoton(city, radiusMiles).catch((cause) => ({
    roasters: [] as LocalRoaster[],
    errors: [formatCause(cause)],
  }));

  let overpassError: string | null = null;
  let overpassTimedOut = false;
  const overpass = Promise.race([
    findRoastersFromOverpass(city, radiusMiles).catch((cause) => {
      overpassError = formatCause(cause);
      return [] as LocalRoaster[];
    }),
    new Promise<LocalRoaster[]>((resolve) => {
      setTimeout(() => {
        overpassTimedOut = true;
        resolve([]);
      }, 8000);
    }),
  ]);

  const [overpassHits, photonResult] = await Promise.all([overpass, photon]);

  if (debug) {
    const photonDetail = photonResult.errors.length
      ? `${photonResult.roasters.length} hits; ${photonResult.errors.join(" | ")}`
      : `${photonResult.roasters.length} hits`;
    debugNote(debug, "photon", photonDetail);

    const overpassDetail = overpassError
      ? `${overpassHits.length} hits; ${overpassError}`
      : overpassTimedOut && overpassHits.length === 0
        ? "timed out after 8s"
        : `${overpassHits.length} hits`;
    debugNote(debug, "overpass", overpassDetail);
  }

  return uniqueByName([...overpassHits, ...photonResult.roasters]).filter(
    (roaster) => !isChainShop(roaster.name),
  );
}

export async function findLocalRoasters(city: City) {
  return findNearbyRoasters(city, NEARBY_RADIUS_MILES);
}
