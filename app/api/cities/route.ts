import { PHOTON_TIMEOUT_MS } from "@/lib/geo";
import type { City, CitySearchResponse } from "@/lib/types";

const PLACE_TYPES = new Set([
  "city",
  "town",
  "village",
  "municipality",
  "borough",
  "suburb",
]);

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    osm_id?: number;
    osm_type?: string;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    state?: string;
    country?: string;
  };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

function toCity(feature: PhotonFeature): City | null {
  const properties = feature.properties;
  const coordinates = feature.geometry?.coordinates;
  const name = properties?.name?.trim();

  if (
    !properties ||
    !name ||
    !coordinates ||
    coordinates.length < 2 ||
    properties.osm_key !== "place" ||
    !properties.osm_value ||
    !PLACE_TYPES.has(properties.osm_value)
  ) {
    return null;
  }

  const region = properties.state?.trim() || null;
  const country = properties.country?.trim() || "";
  const label = [name, region, country].filter(Boolean).join(", ");

  return {
    id: `${properties.osm_type ?? "place"}:${properties.osm_id ?? label}`,
    name,
    region,
    country,
    label,
    longitude: coordinates[0],
    latitude: coordinates[1],
  };
}

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";

  if (query.length < 2) {
    return Response.json({ cities: [] } satisfies CitySearchResponse);
  }

  const photonUrl = new URL("https://photon.komoot.io/api/");
  photonUrl.searchParams.set("q", query);
  photonUrl.searchParams.set("limit", "12");
  photonUrl.searchParams.set("lang", "en");

  let response: Response;
  try {
    response = await fetch(photonUrl, {
      headers: {
        "User-Agent": "coffee-finder/0.1 (local city autocomplete)",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(PHOTON_TIMEOUT_MS),
    });
  } catch {
    return Response.json({ cities: [] } satisfies CitySearchResponse);
  }

  if (!response.ok) {
    return Response.json(
      { cities: [] } satisfies CitySearchResponse,
      { status: 502 },
    );
  }

  const data = (await response.json()) as PhotonResponse;
  const seen = new Set<string>();
  const cities: City[] = [];

  for (const feature of data.features ?? []) {
    const city = toCity(feature);
    if (!city || seen.has(city.label)) {
      continue;
    }
    seen.add(city.label);
    cities.push(city);
    if (cities.length === 6) {
      break;
    }
  }

  return Response.json({ cities } satisfies CitySearchResponse);
}
