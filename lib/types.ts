export interface City {
  id: string;
  name: string;
  region: string | null;
  country: string;
  label: string;
  latitude: number;
  longitude: number;
}

export interface CitySearchResponse {
  cities: City[];
}

export type FlavorId = "fruity" | "balanced" | "bold" | "funky";

export interface CircleOption<Id extends string = string> {
  id: Id;
  label: string;
  image: string;
  alt: string;
  description?: string;
}

export type FlavorOption = CircleOption<FlavorId>;

export type BrewMethodId = "pourover" | "espresso" | "iced" | "unknown";

export type BrewMethodOption = CircleOption<BrewMethodId>;

export type MilkPreferenceId = "yes" | "no" | "unsure";

export type MilkPreferenceOption = CircleOption<MilkPreferenceId>;

export type AdventureId = "scared" | "curious" | "yolo";

export type AdventureOption = CircleOption<AdventureId>;

export interface TasteProfile {
  flavor: FlavorId;
  brewMethod: BrewMethodId;
  milk: MilkPreferenceId;
  adventure: AdventureId;
}

export interface CoffeeAttributes {
  origin: string;
  processing: string;
  flavorNotes: string[];
  roastLevel: string;
  variety: string;
  elevation: string;
  popularity: "popular" | "mixed" | "experimental";
}

export interface TasteMatch {
  attributes: CoffeeAttributes;
  summary: string;
}

export type RecommendationSource = "shopify" | "website" | "in_store";

export interface CoffeeRecommendation {
  id: string;
  roasterName: string;
  productName: string;
  description: string;
  rationale: string;
  roasterLocation: string | null;
  websiteUrl: string | null;
  imageUrl: string | null;
  buyUrl: string;
  source: RecommendationSource;
}

export interface LocalRoasterRecommendation {
  id: string;
  roasterName: string;
  location: string | null;
  description: string;
  rationale: string;
  imageUrl: string | null;
  websiteUrl: string | null;
}

export interface LocalDirectoryRoaster {
  id: string;
  roasterName: string;
  location: string | null;
  websiteUrl: string | null;
  distanceMiles: number | null;
  latitude: number | null;
  longitude: number | null;
  bags: CoffeeRecommendation[];
}

export interface RecommendResponse {
  recommendations: CoffeeRecommendation[];
}

export interface MatchAndRecommendResponse {
  match: TasteMatch;
  recommendations: CoffeeRecommendation[];
  localRoasters?: LocalRoasterRecommendation[];
}
