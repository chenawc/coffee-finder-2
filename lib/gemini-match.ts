import { generateGeminiJson } from "@/lib/gemini";
import { describeTasteProfile } from "@/lib/profile-labels";
import type { CoffeeAttributes, TasteMatch, TasteProfile } from "@/lib/types";

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    origin: { type: "STRING" },
    processing: { type: "STRING" },
    flavorNotes: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    roastLevel: { type: "STRING" },
    variety: { type: "STRING" },
    elevation: { type: "STRING" },
    popularity: {
      type: "STRING",
      enum: ["popular", "mixed", "experimental"],
    },
    summary: { type: "STRING" },
  },
  required: [
    "origin",
    "processing",
    "flavorNotes",
    "roastLevel",
    "variety",
    "elevation",
    "popularity",
    "summary",
  ],
};

function adventureGuidance(adventure: TasteProfile["adventure"]) {
  if (adventure === "scared") {
    return "Use popular, widely loved, easy-to-find coffees. Classic origins, familiar processes, safe crowd-pleasers. Avoid experimental or rare beans.";
  }
  if (adventure === "curious") {
    return "Mix popular crowd-pleasers with a couple of newer or slightly unusual coffees. Keep it approachable, but let them try something new.";
  }
  return "Lean experimental and exotic: unusual origins, natural or anaerobic or co-ferment processes, wild flavor notes, rare varieties. Surprise them.";
}

export function buildMatchPrompt(profile: TasteProfile) {
  const labels = describeTasteProfile(profile);

  return `You are a friendly specialty-coffee guide matching whole-bean coffee to a drinker.

Taste profile:
- flavors they like: ${labels.flavor} (${profile.flavor})
- how they brew: ${labels.brewMethod} (${profile.brewMethod})
- milk: ${labels.milk} (${profile.milk})
- adventurousness: ${labels.adventure} (${profile.adventure})

Adventurousness rule:
${adventureGuidance(profile.adventure)}

Recommend the key coffee attributes that best match them:
- origin (region or country, maybe a typical producing area)
- processing (washed, natural, honey, anaerobic, etc.)
- flavor notes (3 to 6 short notes)
- roast level
- variety (one or two common cultivars, or "flexible" if it does not matter)
- elevation (a simple range or "not picky")
- popularity: popular if scared, mixed if curious, experimental if yolo

Then write a summary of what they might like.
Rules for summary:
- 2 to 4 short sentences only
- very simple, playful, layman's terms
- no coffee-snob jargon unless you instantly explain it
- do not list every attribute like a spec sheet
- talk like a pal who just figured out their coffee vibe
- do not mention you are an AI`;
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function asStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 6);
}

function asPopularity(value: unknown): CoffeeAttributes["popularity"] {
  if (value === "popular" || value === "mixed" || value === "experimental") {
    return value;
  }
  return "mixed";
}

export function parseTasteMatch(raw: string): TasteMatch {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const summary = asString(parsed.summary);
  const flavorNotes = asStringArray(parsed.flavorNotes);

  if (!summary || flavorNotes.length === 0) {
    throw new Error("Match response was missing summary or flavor notes");
  }

  return {
    attributes: {
      origin: asString(parsed.origin) || "flexible",
      processing: asString(parsed.processing) || "washed",
      flavorNotes,
      roastLevel: asString(parsed.roastLevel) || "medium",
      variety: asString(parsed.variety) || "flexible",
      elevation: asString(parsed.elevation) || "not picky",
      popularity: asPopularity(parsed.popularity),
    },
    summary,
  };
}

const FALLBACK_NOTES: Record<TasteProfile["flavor"], string[]> = {
  fruity: ["berries", "stone fruit", "citrus"],
  balanced: ["caramel", "milk chocolate", "red apple"],
  bold: ["chocolate", "toasted nuts", "brown sugar"],
  funky: ["citrus", "cherry", "floral honey"],
};

export function fallbackTasteMatch(profile: TasteProfile): TasteMatch {
  const labels = describeTasteProfile(profile);
  const popularity =
    profile.adventure === "scared"
      ? "popular"
      : profile.adventure === "yolo"
        ? "experimental"
        : "mixed";
  const processing =
    profile.adventure === "yolo" ? "natural or anaerobic" : "washed";
  const roastLevel =
    profile.flavor === "bold"
      ? "medium-dark"
      : profile.flavor === "balanced"
        ? "medium"
        : "light-medium";

  return {
    attributes: {
      origin: "flexible",
      processing,
      flavorNotes: FALLBACK_NOTES[profile.flavor],
      roastLevel,
      variety: "flexible",
      elevation: "not picky",
      popularity,
    },
    summary: `you're on a ${labels.flavor} kick, ${labels.brewMethod}, ${labels.milk}. ${labels.adventure} energy. we'll grab nearby bags that fit that vibe.`,
  };
}

export async function matchTasteWithGemini(
  profile: TasteProfile,
): Promise<TasteMatch> {
  try {
    const text = await generateGeminiJson({
      prompt: buildMatchPrompt(profile),
      responseSchema: RESPONSE_SCHEMA,
    });
    return parseTasteMatch(text);
  } catch (cause) {
    const message =
      cause instanceof Error ? cause.message.split("\n")[0] : String(cause);
    console.error("[match] taste gemini failed, using fallback", message);
    return fallbackTasteMatch(profile);
  }
}
