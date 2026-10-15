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
  {
    names: ["queens"],
    regions: ["new york", "ny"],
    bounds: { minLat: 40.54, maxLat: 40.81, minLon: -73.96, maxLon: -73.7 },
  },
  {
    names: ["bronx", "the bronx"],
    regions: ["new york", "ny"],
    bounds: { minLat: 40.78, maxLat: 40.92, minLon: -73.93, maxLon: -73.76 },
  },
  {
    names: ["staten island"],
    regions: ["new york", "ny"],
    bounds: { minLat: 40.47, maxLat: 40.65, minLon: -74.26, maxLon: -74.05 },
  },
  {
    names: ["portland"],
    regions: ["oregon", "or"],
    bounds: { minLat: 45.43, maxLat: 45.65, minLon: -122.84, maxLon: -122.47 },
  },
  {
    names: ["seattle"],
    regions: ["washington", "wa"],
    bounds: { minLat: 47.49, maxLat: 47.74, minLon: -122.44, maxLon: -122.22 },
  },
  {
    names: ["san diego"],
    regions: ["california", "ca"],
    bounds: { minLat: 32.54, maxLat: 33.11, minLon: -117.28, maxLon: -116.9 },
  },
];

const NYC_AREA = {
  regions: ["new york", "ny"],
  bounds: {
    minLat: 40.47,
    maxLat: 40.92,
    minLon: -74.26,
    maxLon: -73.7,
  },
};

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

  if (
    inBounds(city, NYC_AREA.bounds) &&
    (region === "" || NYC_AREA.regions.includes(region))
  ) {
    return true;
  }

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
