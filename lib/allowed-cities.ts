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
