import { PHOTON_TIMEOUT_MS } from "@/lib/geo";
import type { City } from "@/lib/types";

interface PhotonProperties {
  name?: string;
  locality?: string;
  district?: string;
  city?: string;
  state?: string;
  country?: string;
}

interface PhotonResponse {
  features?: Array<{
    geometry?: { coordinates?: [number, number] };
    properties?: PhotonProperties;
  }>;
}

function clean(value: string | undefined) {
  return value?.trim() || "";
}

function normalizeName(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(coffee|coffees|roaster|roasters|roasting|company|co)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function namesSimilar(left: string, right: string) {
  const a = normalizeName(left);
  const b = normalizeName(right);
  if (!a || !b) {
    return false;
  }
  return a === b || a.includes(b) || b.includes(a);
}

function significantTokens(value: string) {
  return normalizeName(value)
    .replace(/\b(the|and|a|an|cafe|shop|specialty|local)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

export function namesLooselySimilar(left: string, right: string) {
  if (namesSimilar(left, right)) {
    return true;
  }

  const a = significantTokens(left);
  const b = significantTokens(right);
  if (a.length === 0 || b.length === 0) {
    return false;
  }
  if (a.join(" ") === b.join(" ")) {
    return true;
  }

  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  if (shorter.length < 2) {
    return false;
  }
  return shorter.every((token) => longer.includes(token));
}

export function formatRoasterLocation(properties: PhotonProperties) {
  const city = clean(properties.city);
  const neighborhood = clean(properties.locality) || clean(properties.district);
  const state = clean(properties.state);

  if (neighborhood && city) {
    if (neighborhood.toLowerCase() === city.toLowerCase()) {
      return city;
    }
    return `${neighborhood}, ${city}`;
  }

  return city || neighborhood || state || null;
}

export async function lookupRoasterLocation(
  roasterName: string,
  near?: City | null,
): Promise<string | null> {
  const queries = [roasterName];
  if (near?.name) {
    queries.push(`${roasterName} ${near.name}`);
  }

  for (const query of queries) {
    try {
      const url = new URL("https://photon.komoot.io/api/");
      url.searchParams.set("q", query);
      url.searchParams.set("limit", "5");
      url.searchParams.set("lang", "en");
      if (near) {
        url.searchParams.set("lat", String(near.latitude));
        url.searchParams.set("lon", String(near.longitude));
      }

      const response = await fetch(url, {
        headers: {
          "User-Agent": "coffee-finder/0.1 (roaster location lookup)",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(PHOTON_TIMEOUT_MS),
      });

      if (!response.ok) {
        continue;
      }

      const data = (await response.json()) as PhotonResponse;
      const match = (data.features ?? []).find((feature) => {
        const name = feature.properties?.name;
        return name ? namesSimilar(name, roasterName) : false;
      });

      const location = match?.properties
        ? formatRoasterLocation(match.properties)
        : null;
      if (location) {
        return location;
      }
    } catch {
      continue;
    }
  }

  return null;
}

export async function fillRoasterLocations<
  T extends { roasterName: string; roasterLocation?: string | null },
>(items: T[], near?: City | null): Promise<T[]> {
  return Promise.all(
    items.map(async (item) => {
      if (item.roasterLocation) {
        return item;
      }
      try {
        const roasterLocation = await lookupRoasterLocation(
          item.roasterName,
          near,
        );
        return { ...item, roasterLocation };
      } catch {
        return item;
      }
    }),
  );
}
