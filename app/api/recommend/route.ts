import { PUBLIC_ERRORS, toPublicError } from "@/lib/public-error";
import { recommendCoffees } from "@/lib/recommend";
import type { City, TasteMatch, TasteProfile } from "@/lib/types";

const FLAVORS = new Set(["fruity", "balanced", "bold", "funky"]);
const BREW_METHODS = new Set(["pourover", "espresso", "iced", "unknown"]);
const MILKS = new Set(["yes", "no", "unsure"]);
const ADVENTURES = new Set(["scared", "curious", "yolo"]);

function isCity(value: unknown): value is City {
  if (!value || typeof value !== "object") {
    return false;
  }
  const city = value as Partial<City>;
  return (
    typeof city.id === "string" &&
    typeof city.name === "string" &&
    typeof city.country === "string" &&
    typeof city.label === "string" &&
    typeof city.latitude === "number" &&
    typeof city.longitude === "number"
  );
}

function isTasteProfile(value: unknown): value is TasteProfile {
  if (!value || typeof value !== "object") {
    return false;
  }
  const profile = value as Partial<TasteProfile>;
  return (
    typeof profile.flavor === "string" &&
    FLAVORS.has(profile.flavor) &&
    typeof profile.brewMethod === "string" &&
    BREW_METHODS.has(profile.brewMethod) &&
    typeof profile.milk === "string" &&
    MILKS.has(profile.milk) &&
    typeof profile.adventure === "string" &&
    ADVENTURES.has(profile.adventure)
  );
}

function isTasteMatch(value: unknown): value is TasteMatch {
  if (!value || typeof value !== "object") {
    return false;
  }
  const match = value as Partial<TasteMatch>;
  const attributes = match.attributes;
  return (
    typeof match.summary === "string" &&
    !!attributes &&
    typeof attributes.origin === "string" &&
    typeof attributes.processing === "string" &&
    Array.isArray(attributes.flavorNotes)
  );
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ error: PUBLIC_ERRORS.lostAnswers }, { status: 400 });
  }

  const { city, profile, match } = body as {
    city?: unknown;
    profile?: unknown;
    match?: unknown;
  };

  if (!isCity(city) || !isTasteProfile(profile) || !isTasteMatch(match)) {
    return Response.json({ error: PUBLIC_ERRORS.lostAnswers }, { status: 400 });
  }

  try {
    const recommendations = await recommendCoffees({ city, profile, match });
    return Response.json({ recommendations });
  } catch (error) {
    console.error("[recommend]", error);
    return Response.json({ error: toPublicError(error) }, { status: 502 });
  }
}
