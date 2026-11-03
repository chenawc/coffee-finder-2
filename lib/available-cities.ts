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
  {
    pickerLabel: "manhattan",
    city: {
      id: "R:8398124",
      name: "Manhattan",
      region: "New York",
      country: "United States",
      label: "Manhattan, New York, United States",
      longitude: -73.9855319,
      latitude: 40.7579554,
    },
  },
  {
    pickerLabel: "brooklyn",
    city: {
      id: "R:9691750",
      name: "Brooklyn",
      region: "New York",
      country: "United States",
      label: "Brooklyn, New York, United States",
      longitude: -73.9497211,
      latitude: 40.6526006,
    },
  },
  {
    pickerLabel: "queens",
    city: {
      id: "R:9691819",
      name: "Queens",
      region: "New York",
      country: "United States",
      label: "Queens, New York, United States",
      longitude: -73.8283132,
      latitude: 40.7135078,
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

export function matchAvailableCity(city: City): City | null {
  const name = fold(city.name);
  const region = fold(city.region ?? "");
  const match = AVAILABLE_CITIES.find((option) => {
    const optionName = fold(option.city.name);
    const optionRegion = fold(option.city.region ?? "");
    if (optionName !== name && fold(option.pickerLabel) !== name) {
      return false;
    }
    return !region || region === optionRegion;
  });
  return match?.city ?? null;
}
