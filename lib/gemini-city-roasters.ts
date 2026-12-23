import { isChainShop, omitChainShops } from "@/lib/chain-shops";
import { generateGeminiJson } from "@/lib/gemini";
import {
  CITY_ROASTER_HARD_MS,
  CITY_ROASTER_SOFT_MS,
  cityRoasterCacheKey,
} from "@/lib/match-cache";
import { debugNote, formatCause, logMatchSection, type MatchDebug } from "@/lib/match-debug";
import { isPlaceholderShopName } from "@/lib/placeholder-cache";
import { readThroughSwr } from "@/lib/swr-cache";
import type { City } from "@/lib/types";

export const CITY_ROASTER_SUGGESTION_COUNT = 50;

export interface CityRoasterSuggestion {
  name: string;
  neighborhood: string | null;
}

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    roasters: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          neighborhood: { type: "STRING" },
        },
        required: ["name"],
      },
    },
  },
  required: ["roasters"],
};

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function parseCityRoasterSuggestions(raw: string): CityRoasterSuggestion[] {
  const parsed = JSON.parse(raw) as { roasters?: unknown };
  const rows = Array.isArray(parsed.roasters) ? parsed.roasters : [];
  const seen = new Set<string>();
  const suggestions: CityRoasterSuggestion[] = [];

  for (const row of rows) {
    if (!row || typeof row !== "object") {
      continue;
    }
    const name = asString((row as { name?: unknown }).name);
    if (!name || isChainShop(name) || seen.has(name.toLowerCase())) {
      continue;
    }
    seen.add(name.toLowerCase());
    suggestions.push({
      name,
      neighborhood: asString((row as { neighborhood?: unknown }).neighborhood) || null,
    });
    if (suggestions.length === CITY_ROASTER_SUGGESTION_COUNT) {
      break;
    }
  }

  return suggestions;
}

function buildCityRoasterPrompt(city: City) {
  return `You know specialty coffee in ${city.label}.

List the top ${CITY_ROASTER_SUGGESTION_COUNT} real coffee roasters that roast or have a shop in or very near ${city.label}.
Use the common public name a shopper would search, like "Be Bright Coffee" or "Intelligentsia Coffee".
Prefer local or regional roasters over huge national chains.
Never include chain brands with many locations, such as Starbucks, Peet's, Dunkin, Dutch Bros, Blue Bottle, Philz, or The Coffee Bean & Tea Leaf.
Include a neighborhood or city if you know it.
Do not invent shops. If you know fewer than ${CITY_ROASTER_SUGGESTION_COUNT} real ones, return fewer.
Do not include cafes that only serve coffee and do not roast.`;
}

async function loadCityRoastersFromGemini(
  city: City,
  debug?: MatchDebug,
): Promise<CityRoasterSuggestion[]> {
  if (!process.env.GEMINI_API_KEY) {
    if (debug) {
      debugNote(debug, "gemini city-50", "skipped (no GEMINI_API_KEY)");
    }
    return [];
  }

  try {
    const text = await generateGeminiJson({
      prompt: buildCityRoasterPrompt(city),
      responseSchema: RESPONSE_SCHEMA,
    });
    return parseCityRoasterSuggestions(text);
  } catch (cause) {
    if (debug) {
      debugNote(debug, "gemini city-50", formatCause(cause));
    }
    return [];
  }
}

export async function suggestCityRoastersWithGemini(
  city: City,
  debug?: MatchDebug,
  force = false,
): Promise<CityRoasterSuggestion[]> {
  const { value, status } = await readThroughSwr({
    key: cityRoasterCacheKey(city),
    softMs: CITY_ROASTER_SOFT_MS,
    hardMs: CITY_ROASTER_HARD_MS,
    load: () => loadCityRoastersFromGemini(city, debug),
    isReusable: (suggestions) =>
      suggestions.length > 0 &&
      !suggestions.some((suggestion) => isPlaceholderShopName(suggestion.name)),
    force,
  });

  if (debug) {
    debugNote(
      debug,
      "gemini city-50",
      `${status} cache · ${value.length} names`,
    );
  }
  logMatchSection(`city-50 cache (${city.label})`, [
    `${status} · ${value.length} names`,
  ]);
  return omitChainShops(value, (suggestion) => suggestion.name);
}
