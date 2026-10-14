import type { City } from "@/lib/types";

interface AllowedPlace {
  names: string[];
  regions: string[];
  bounds: {
    minLat: number;
    maxLat: number;
    minLon: number;
    maxLon: number;
  };
}

const ALLOWED_PLACES: AllowedPlace[] = [
  {
    names: ["los angeles"],
    regions: ["california", "ca"],
    bounds: { minLat: 33.7, maxLat: 34.34, minLon: -118.67, maxLon: -118.15 },
  },
  {
    names: ["san francisco"],
    regions: ["california", "ca"],
    bounds: { minLat: 37.71, maxLat: 37.83, minLon: -122.52, maxLon: -122.35 },
  },
  {
    names: ["denver"],
    regions: ["colorado", "co"],
    bounds: { minLat: 39.6, maxLat: 39.86, minLon: -105.12, maxLon: -104.82 },
  },
  {
    names: ["new york", "new york city", "nyc"],
    regions: ["new york", "ny"],
    bounds: { minLat: 40.57, maxLat: 40.92, minLon: -74.05, maxLon: -73.72 },
  },
  {
    names: ["manhattan"],
    regions: ["new york", "ny"],
    bounds: { minLat: 40.68, maxLat: 40.88, minLon: -74.04, maxLon: -73.9 },
  },
  {
    names: ["brooklyn"],
    regions: ["new york", "ny"],
    bounds: { minLat: 40.57, maxLat: 40.74, minLon: -74.05, maxLon: -73.83 },
  },
];

function fold(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function inUsa(city: City) {
  const country = fold(city.country);
  return (
    country === "" ||
    country === "united states" ||
    country === "united states of america" ||
    country === "usa" ||
    country === "us"
  );
}

function inBounds(city: City, bounds: AllowedPlace["bounds"]) {
  return (
    city.latitude >= bounds.minLat &&
    city.latitude <= bounds.maxLat &&
    city.longitude >= bounds.minLon &&
    city.longitude <= bounds.maxLon
  );
}

export function isAllowedCity(city: City) {
  if (!inUsa(city)) {
    return false;
  }

  const name = fold(city.name);
  const region = fold(city.region ?? "");

  return ALLOWED_PLACES.some((place) => {
    if (!place.names.includes(name)) {
      return false;
    }
    if (place.regions.includes(region)) {
      return true;
    }
    return region === "" && inBounds(city, place.bounds);
  });
}
