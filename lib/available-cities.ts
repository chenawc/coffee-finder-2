import type { City } from "@/lib/types";

export interface AvailableCity {
  pickerLabel: string;
  city: City;
}

export const AVAILABLE_CITIES: AvailableCity[] = [
  {
    pickerLabel: "los angeles",
    city: {
      id: "R:207359",
      name: "Los Angeles",
      region: "California",
      country: "United States",
      label: "Los Angeles, California, United States",
      longitude: -118.2427676,
      latitude: 34.0536923,
    },
  },
  {
    pickerLabel: "san francisco",
    city: {
      id: "R:111968",
      name: "San Francisco",
      region: "California",
      country: "United States",
      label: "San Francisco, California, United States",
      longitude: -122.4075201,
      latitude: 37.7879363,
    },
  },
  {
    pickerLabel: "new york city",
    city: {
      id: "R:175905",
      name: "New York",
      region: "New York",
      country: "United States",
      label: "New York, New York, United States",
      longitude: -74.0060152,
      latitude: 40.7127281,
    },
  },
];

function fold(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const NYC_ALIASES = new Set([
  "new york",
  "new york city",
  "nyc",
  "manhattan",
  "brooklyn",
  "queens",
  "bronx",
  "the bronx",
  "staten island",
]);

export function matchAvailableCity(city: City): City | null {
  const name = fold(city.name);
  const region = fold(city.region ?? "");

  for (const option of AVAILABLE_CITIES) {
    const optionName = fold(option.city.name);
    const optionRegion = fold(option.city.region ?? "");
    const regionOk = !region || region === optionRegion;

    if (
      (optionName === name || fold(option.pickerLabel) === name) &&
      regionOk
    ) {
      return option.city;
    }
    if (
      optionName === "new york" &&
      NYC_ALIASES.has(name) &&
      (!region || region === "new york" || region === "ny")
    ) {
      return option.city;
    }
  }

  return null;
}
