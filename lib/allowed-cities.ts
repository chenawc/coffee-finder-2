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

const LA: AllowedPlace = {
  names: ["los angeles"],
  regions: ["california", "ca"],
  bounds: { minLat: 33.7, maxLat: 34.34, minLon: -118.67, maxLon: -118.15 },
};

const SF: AllowedPlace = {
  names: ["san francisco"],
  regions: ["california", "ca"],
  bounds: { minLat: 37.71, maxLat: 37.83, minLon: -122.52, maxLon: -122.35 },
};

const NYC: AllowedPlace = {
  names: [
    "new york",
    "new york city",
    "nyc",
    "manhattan",
    "brooklyn",
    "queens",
    "bronx",
    "the bronx",
    "staten island",
  ],
  regions: ["new york", "ny"],
  bounds: { minLat: 40.49, maxLat: 40.92, minLon: -74.26, maxLon: -73.7 },
};

const ALLOWED_PLACES: AllowedPlace[] = [LA, SF, NYC];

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

function matchesPlace(city: City, place: AllowedPlace) {
  const name = fold(city.name);
  const region = fold(city.region ?? "");
  if (!place.names.includes(name)) {
    return false;
  }
  if (place.regions.includes(region)) {
    return true;
  }
  return region === "" && inBounds(city, place.bounds);
}

export function isAllowedCity(city: City) {
  if (!inUsa(city)) {
    return false;
  }
  return ALLOWED_PLACES.some((place) => matchesPlace(city, place));
}

export function isLosAngeles(city: City) {
  return inUsa(city) && matchesPlace(city, LA);
}

export function isSanFrancisco(city: City) {
  return inUsa(city) && matchesPlace(city, SF);
}

export function isNewYorkCity(city: City) {
  return inUsa(city) && matchesPlace(city, NYC);
}
