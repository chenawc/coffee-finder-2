import { generateGeminiJson } from "@/lib/gemini";
import { parseTasteMatch } from "@/lib/gemini-match";
import {
  EXPANDED_BAG_COUNT,
  fallbackRecommendations,
  parsePicks,
} from "@/lib/gemini-recommend";
import {
  LOCAL_ROASTER_PICK_COUNT,
  excludePickedRoasters,
  fallbackLocalRoasters,
  parseLocalRoasterPicks,
  type LocalRoasterCandidate,
} from "@/lib/local-roaster-picks";
import { describeTasteProfile } from "@/lib/profile-labels";
import type { CatalogCandidate } from "@/lib/shopify-catalog";
import type {
  City,
  CoffeeRecommendation,
  LocalRoasterRecommendation,
  TasteMatch,
  TasteProfile,
} from "@/lib/types";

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
    picks: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          id: { type: "STRING" },
          description: { type: "STRING" },
          rationale: { type: "STRING" },
        },
        required: ["id", "description", "rationale"],
      },
    },
    localRoasters: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          id: { type: "STRING" },
          description: { type: "STRING" },
          rationale: { type: "STRING" },
        },
        required: ["id", "description", "rationale"],
      },
    },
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
    "picks",
    "localRoasters",
  ],
};

function adventureGuidance(adventure: TasteProfile["adventure"]) {
  if (adventure === "scared") {
    return "Use popular, widely loved, easy-to-find coffees. Classic origins, familiar processes, safe crowd-pleasers.";
  }
  if (adventure === "curious") {
    return "Mix popular crowd-pleasers with a couple of newer or slightly unusual coffees.";
  }
  return "Lean experimental and exotic: unusual origins, natural or anaerobic or co-ferment processes, wild flavor notes.";
}

function buildCompletePrompt({
  city,
  profile,
  candidates,
  localRoasters,
  unmatchedLocal,
}: {
  city: City;
  profile: TasteProfile;
  candidates: CatalogCandidate[];
  localRoasters: string[];
  unmatchedLocal: LocalRoasterCandidate[];
}) {
  const labels = describeTasteProfile(profile);
  const list = candidates
    .map(
      (candidate, index) =>
        `${index + 1}. id=${candidate.id}
   roaster: ${candidate.roasterName}
   bag: ${candidate.productName}
   local: yes, nearby
   notes: ${candidate.description}`,
    )
    .join("\n\n");
  const localList = unmatchedLocal
    .map(
      (roaster) =>
        `id=${roaster.id}
   name: ${roaster.name}
   location: ${roaster.location || "nearby"}
   miles: ${roaster.distanceMiles.toFixed(1)}
   catalog bags: ${roaster.hasCatalogBags ? "yes" : "none"}
   website: ${roaster.websiteUrl ? "yes" : "unknown"}`,
    )
    .join("\n\n");

  return `You are a friendly specialty-coffee guide.

Taste profile:
- flavors they like: ${labels.flavor} (${profile.flavor})
- how they brew: ${labels.brewMethod} (${profile.brewMethod})
- milk: ${labels.milk} (${profile.milk})
- adventurousness: ${labels.adventure} (${profile.adventure})
They live near: ${city.label}
Nearby roasters (map-verified): ${localRoasters.join(", ") || "none confirmed"}

Adventurousness rule:
${adventureGuidance(profile.adventure)}

Do three jobs in one reply:

1. Recommend the key coffee attributes that best match them:
- origin, processing, flavor notes (3 to 6), roast level, variety, elevation
- popularity: popular if scared, mixed if curious, experimental if yolo
Then write a summary of what they might like.
Summary rules:
- 2 to 4 short sentences only
- very simple, playful, layman's terms
- no coffee-snob jargon unless you instantly explain it
- do not mention you are an AI

2. Rank whole-bean bags from the candidate list, best taste match first.
- Pick up to ${EXPANDED_BAG_COUNT} bags
- Order picks from best match to weakest match for THIS drinker
- Every candidate is already from a roaster near the drinker
- Do not invent roasters or bags
- Prefer different roasters; never pick more than 1 bag from the same roaster
- If fewer than ${EXPANDED_BAG_COUNT} good matches exist, return fewer
- For each pick: exact candidate id, 1 short playful description, 1 short rationale for THEM

3. Pick up to ${LOCAL_ROASTER_PICK_COUNT} nearby roasters for a "more shops" list.
- Only pick from the leftover-roaster list
- Do NOT pick a shop you already chose a bag from in step 2
- Include both shops with Catalog bags that you did not pick, and shops with no Catalog bags
- Choose the shops most likely to fit their taste
- Prefer specialty shops with a website
- Skip national chain cafes
- Do not invent roasters
- For each: exact id, 1 short playful description of the shop, 1 short rationale for THEM
- If the leftover-roaster list is empty, return an empty localRoasters array

Candidates:
${list}

Leftover nearby roasters (after skipping shops you pick bags from):
${localList || "none"}`;
}

function parseComplete(
  raw: string,
  candidates: CatalogCandidate[],
  unmatchedLocal: LocalRoasterCandidate[],
) {
  const match = parseTasteMatch(raw);
  const recommendations = parsePicks(raw, candidates, EXPANDED_BAG_COUNT);
  if (recommendations.length === 0) {
    throw new Error("Gemini returned no bag picks");
  }
  const leftoverPool = excludePickedRoasters(unmatchedLocal, recommendations);
  const localRoasters = leftoverPool.length
    ? parseLocalRoasterPicks(raw, leftoverPool, match)
    : [];
  return { match, recommendations, localRoasters };
}

export async function matchAndPickWithGemini({
  city,
  profile,
  candidates,
  localRoasters,
  unmatchedLocal,
}: {
  city: City;
  profile: TasteProfile;
  candidates: CatalogCandidate[];
  localRoasters: string[];
  unmatchedLocal: LocalRoasterCandidate[];
}): Promise<{
  match: TasteMatch;
  recommendations: CoffeeRecommendation[];
  localRoasters: LocalRoasterRecommendation[];
}> {
  const text = await generateGeminiJson({
    prompt: buildCompletePrompt({
      city,
      profile,
      candidates,
      localRoasters,
      unmatchedLocal,
    }),
    responseSchema: RESPONSE_SCHEMA,
  });

  return parseComplete(text, candidates, unmatchedLocal);
}

const PICKS_SCHEMA = {
  type: "OBJECT",
  properties: {
    picks: RESPONSE_SCHEMA.properties.picks,
    localRoasters: RESPONSE_SCHEMA.properties.localRoasters,
  },
  required: ["picks", "localRoasters"],
};

function buildPicksPrompt({
  city,
  profile,
  match,
  candidates,
  localRoasters,
  unmatchedLocal,
}: {
  city: City;
  profile: TasteProfile;
  match: TasteMatch;
  candidates: CatalogCandidate[];
  localRoasters: string[];
  unmatchedLocal: LocalRoasterCandidate[];
}) {
  const labels = describeTasteProfile(profile);
  const attrs = match.attributes;
  const list = candidates
    .map(
      (candidate, index) =>
        `${index + 1}. id=${candidate.id}
   roaster: ${candidate.roasterName}
   bag: ${candidate.productName}
   local: yes, nearby
   notes: ${candidate.description}`,
    )
    .join("\n\n");
  const localList = unmatchedLocal
    .map(
      (roaster) =>
        `id=${roaster.id}
   name: ${roaster.name}
   location: ${roaster.location || "nearby"}
   miles: ${roaster.distanceMiles.toFixed(1)}
   catalog bags: ${roaster.hasCatalogBags ? "yes" : "none"}
   website: ${roaster.websiteUrl ? "yes" : "unknown"}`,
    )
    .join("\n\n");

  return `You are ranking coffee for a real person. Their taste summary is already written.

Taste profile:
- flavors they like: ${labels.flavor} (${profile.flavor})
- how they brew: ${labels.brewMethod} (${profile.brewMethod})
- milk: ${labels.milk} (${profile.milk})
- adventurousness: ${labels.adventure} (${profile.adventure})
Matched attributes: ${attrs.origin}, ${attrs.processing}, ${attrs.roastLevel} roast, ${attrs.variety}, ${attrs.flavorNotes.join(", ")}, ${attrs.popularity}
They live near: ${city.label}
Nearby roasters (map-verified): ${localRoasters.join(", ") || "none confirmed"}

Adventurousness rule:
${adventureGuidance(profile.adventure)}

Do two jobs:

1. Rank whole-bean bags from the candidate list, best taste match first.
- Pick up to ${EXPANDED_BAG_COUNT} bags
- Order picks from best match to weakest match for THIS drinker
- Every candidate is already from a roaster near the drinker
- Do not invent roasters or bags
- Prefer different roasters; never pick more than 1 bag from the same roaster
- If fewer than ${EXPANDED_BAG_COUNT} good matches exist, return fewer
- For each pick: exact candidate id, 1 short playful description, 1 short rationale for THEM

2. Pick up to ${LOCAL_ROASTER_PICK_COUNT} nearby roasters for a "more shops" list.
- Only pick from the leftover-roaster list
- Do NOT pick a shop you already chose a bag from in step 1
- Include both shops with Catalog bags that you did not pick, and shops with no Catalog bags
- Choose the shops most likely to fit their taste
- Prefer specialty shops with a website
- Skip national chain cafes
- Do not invent roasters
- For each: exact id, 1 short playful description of the shop, 1 short rationale for THEM
- If the leftover-roaster list is empty, return an empty localRoasters array

Candidates:
${list}

Leftover nearby roasters (after skipping shops you pick bags from):
${localList || "none"}`;
}

export async function pickBagsAndLeftoversWithGemini({
  city,
  profile,
  match,
  candidates,
  localRoasters,
  unmatchedLocal,
}: {
  city: City;
  profile: TasteProfile;
  match: TasteMatch;
  candidates: CatalogCandidate[];
  localRoasters: string[];
  unmatchedLocal: LocalRoasterCandidate[];
}): Promise<{
  recommendations: CoffeeRecommendation[];
  localRoasters: LocalRoasterRecommendation[];
}> {
  try {
    const text = await generateGeminiJson({
      prompt: buildPicksPrompt({
        city,
        profile,
        match,
        candidates,
        localRoasters,
        unmatchedLocal,
      }),
      responseSchema: PICKS_SCHEMA,
    });
    const recommendations = parsePicks(text, candidates, EXPANDED_BAG_COUNT);
    if (recommendations.length === 0) {
      throw new Error("Gemini returned no bag picks");
    }
    const leftoverPool = excludePickedRoasters(unmatchedLocal, recommendations);
    return {
      recommendations,
      localRoasters: leftoverPool.length
        ? parseLocalRoasterPicks(text, leftoverPool, match)
        : [],
    };
  } catch (cause) {
    const recommendations = fallbackRecommendations(candidates, match);
    if (recommendations.length === 0) {
      throw cause instanceof Error ? cause : new Error(String(cause));
    }
    return {
      recommendations,
      localRoasters: fallbackLocalRoasters(
        excludePickedRoasters(unmatchedLocal, recommendations),
        match,
      ),
    };
  }
}
