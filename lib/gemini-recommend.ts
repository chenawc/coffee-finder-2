import {
  bagsForRoaster,
  canAddBagForRoaster,
  limitBagsPerRoaster,
} from "@/lib/bag-limits";
import { generateGeminiJson } from "@/lib/gemini";
import { describeTasteProfile } from "@/lib/profile-labels";
import type { CatalogCandidate } from "@/lib/shopify-catalog";
import type {
  City,
  CoffeeRecommendation,
  TasteMatch,
  TasteProfile,
} from "@/lib/types";

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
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
  },
  required: ["picks"],
};

function adventureGuidance(adventure: TasteProfile["adventure"]) {
  if (adventure === "scared") {
    return "Prefer popular, easy, widely loved bags. Skip wild experiments.";
  }
  if (adventure === "curious") {
    return "Mix a familiar crowd-pleaser with something a little new.";
  }
  return "Lean experimental, funky, or exotic bags.";
}

export const EXPANDED_BAG_COUNT = 10;

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function recommendationFromCandidate(
  candidate: CatalogCandidate,
  match: TasteMatch,
): CoffeeRecommendation {
  const notes = match.attributes.flavorNotes.slice(0, 2).join(" and ");

  return {
    id: candidate.id,
    roasterName: candidate.roasterName,
    productName: candidate.productName,
    description:
      candidate.description.split(/(?<=\.)\s+/)[0] ||
      `${candidate.productName} is a whole-bean bag from ${candidate.roasterName}.`,
    rationale: notes
      ? `This one lines up with the ${match.attributes.roastLevel} ${notes} vibe we mapped for you.`
      : "this bag fits the vibe we found.",
    imageUrl: candidate.imageUrl,
    buyUrl: candidate.buyUrl,
    source: "shopify",
    roasterLocation: candidate.roasterLocation,
    websiteUrl: candidate.websiteUrl,
  };
}

export function fallbackRecommendations(
  candidates: CatalogCandidate[],
  match: TasteMatch,
): CoffeeRecommendation[] {
  const recommendations: CoffeeRecommendation[] = [];

  for (const candidate of candidates) {
    if (!canAddBagForRoaster(recommendations, candidate.roasterName)) {
      continue;
    }
    recommendations.push(recommendationFromCandidate(candidate, match));
    if (recommendations.length === 3) {
      break;
    }
  }

  return recommendations;
}

function nextExpandCandidate(
  remaining: CatalogCandidate[],
  picks: CoffeeRecommendation[],
) {
  const eligible = remaining.filter((candidate) =>
    canAddBagForRoaster(picks, candidate.roasterName),
  );
  return (
    eligible.find(
      (candidate) => bagsForRoaster(picks, candidate.roasterName) === 0,
    ) ?? eligible[0]
  );
}

export function expandRecommendations(
  picks: CoffeeRecommendation[],
  candidates: CatalogCandidate[],
  match: TasteMatch,
  limit = EXPANDED_BAG_COUNT,
): CoffeeRecommendation[] {
  const expanded = limitBagsPerRoaster(picks);
  const usedIds = new Set(expanded.map((pick) => pick.id));
  const remaining = candidates.filter(
    (candidate) => !usedIds.has(candidate.id),
  );

  while (expanded.length < limit) {
    const candidate = nextExpandCandidate(remaining, expanded);
    if (!candidate) {
      break;
    }
    expanded.push(recommendationFromCandidate(candidate, match));
    remaining.splice(remaining.indexOf(candidate), 1);
  }

  return expanded;
}

export function parsePicks(
  raw: string,
  candidates: CatalogCandidate[],
  limit = EXPANDED_BAG_COUNT,
) {
  const parsed = JSON.parse(raw) as { picks?: unknown };
  const picks = Array.isArray(parsed.picks) ? parsed.picks : [];
  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const used = new Set<string>();
  const recommendations: CoffeeRecommendation[] = [];

  for (const pick of picks) {
    if (!pick || typeof pick !== "object") {
      continue;
    }
    const row = pick as Record<string, unknown>;
    const candidate = byId.get(asString(row.id));
    if (
      !candidate ||
      used.has(candidate.id) ||
      !canAddBagForRoaster(recommendations, candidate.roasterName)
    ) {
      continue;
    }
    used.add(candidate.id);
    recommendations.push({
      id: candidate.id,
      roasterName: candidate.roasterName,
      productName: candidate.productName,
      description:
        asString(row.description) ||
        candidate.description.split(/(?<=\.)\s+/)[0],
      rationale: asString(row.rationale) || "this bag fits the vibe we found.",
      imageUrl: candidate.imageUrl,
      buyUrl: candidate.buyUrl,
      source: "shopify",
      roasterLocation: candidate.roasterLocation,
      websiteUrl: candidate.websiteUrl,
    });
    if (recommendations.length === limit) {
      break;
    }
  }

  return recommendations;
}

function buildRecommendPrompt({
  city,
  profile,
  match,
  candidates,
  localRoasters,
}: {
  city: City;
  profile: TasteProfile;
  match: TasteMatch;
  candidates: CatalogCandidate[];
  localRoasters: string[];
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

  return `You are ranking whole-bean coffee bags for a real person, best taste match first.

They live near: ${city.label}
Taste: ${labels.flavor}, brew ${labels.brewMethod}, milk ${labels.milk}, ${labels.adventure}
Matched attributes: ${attrs.origin}, ${attrs.processing}, ${attrs.roastLevel} roast, ${attrs.variety}, ${attrs.flavorNotes.join(", ")}, ${attrs.popularity}
Local roasters we spotted: ${localRoasters.join(", ") || "none confirmed"}

Rule for adventurousness:
${adventureGuidance(profile.adventure)}

Only pick from this candidate list. Do not invent roasters or bags.
Every candidate is already from a roaster near the drinker.
Prefer real whole-bean bags, not gear or drinks.
Pick up to ${EXPANDED_BAG_COUNT} bags, ordered best match to weakest match.
Prefer different roasters. Never pick more than 1 bag from the same roaster.
Skip national chain cafes.
If fewer than ${EXPANDED_BAG_COUNT} good matches exist, return fewer.

Candidates:
${list}

For each pick write:
- id: exact candidate id
- description: 1 short playful sentence about the bag, layman's terms
- rationale: 1 short sentence on why THEY might like it, no snob talk`;
}

export async function rankCatalogWithGemini({
  city,
  profile,
  match,
  candidates,
  localRoasters,
}: {
  city: City;
  profile: TasteProfile;
  match: TasteMatch;
  candidates: CatalogCandidate[];
  localRoasters: string[];
}): Promise<CoffeeRecommendation[]> {
  if (!process.env.GEMINI_API_KEY) {
    return fallbackRecommendations(candidates, match);
  }

  try {
    const text = await generateGeminiJson({
      prompt: buildRecommendPrompt({
        city,
        profile,
        match,
        candidates,
        localRoasters,
      }),
      responseSchema: RESPONSE_SCHEMA,
    });
    return parsePicks(text, candidates);
  } catch (error) {
    if (candidates.length >= 3) {
      return fallbackRecommendations(candidates, match);
    }
    throw error;
  }
}
