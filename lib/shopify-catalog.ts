import { isChainShop } from "@/lib/chain-shops";
import { countryToIso } from "@/lib/country";
import { sanitizeHttpUrl, type LocalRoaster } from "@/lib/local-roasters";
import { debugNote, formatCause, type MatchDebug } from "@/lib/match-debug";
import { describeTasteProfile } from "@/lib/profile-labels";
import { bagsFromSameSeller } from "@/lib/seller-match";
import type { City, CoffeeAttributes, TasteProfile } from "@/lib/types";

const SHOPIFY_MCP = "https://catalog.shopify.com/api/ucp/mcp";
const AGENT_PROFILE =
  "https://shopify.dev/ucp/agent-profiles/examples/2026-08-25/valid-with-capabilities.json";

export interface CatalogCandidate {
  id: string;
  roasterName: string;
  productName: string;
  description: string;
  imageUrl: string | null;
  buyUrl: string;
  sellerUrl: string | null;
  websiteUrl: string | null;
  local: boolean;
  roasterLocation: string | null;
}

interface ShopifyMedia {
  type?: string;
  url?: string;
}

interface ShopifySeller {
  name?: string;
  url?: string;
}

interface ShopifyOption {
  name?: string;
  label?: string;
}

interface ShopifyVariant {
  id?: string;
  title?: string;
  url?: string;
  checkout_url?: string;
  description?: { plain?: string; html?: string };
  media?: ShopifyMedia[];
  seller?: ShopifySeller;
  options?: ShopifyOption[];
  availability?: { available?: boolean };
}

interface ShopifyProduct {
  id?: string;
  title?: string;
  description?: { plain?: string; html?: string };
  media?: ShopifyMedia[];
  metadata?: { tech_specs?: string[] };
  variants?: ShopifyVariant[];
}

interface ShopifyMcpResponse {
  result?: {
    structuredContent?: {
      products?: ShopifyProduct[];
    };
  };
  error?: { message?: string };
}

function asText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function homepageFromUrl(url: string | null) {
  const safe = sanitizeHttpUrl(url);
  if (!safe) {
    return null;
  }
  try {
    return new URL(safe).origin;
  } catch {
    return null;
  }
}

function firstImage(media: ShopifyMedia[] | undefined) {
  const image = media?.find((item) => item.type === "image" && item.url);
  return image?.url ?? null;
}

function brandFromSpecs(specs: string[] | undefined) {
  for (const spec of specs ?? []) {
    const match = spec.match(/^(?:Brand|Roaster)\s*:\s*(.+)$/i);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return "";
}

function looksLikeCoffeeBag(text: string) {
  if (
    /k-?cups?|capsules?|pods?|instant|nescaf|ready[- ]to[- ]drink|cold brew can|nitro can/i.test(
      text,
    )
  ) {
    return false;
  }

  if (/equipment|grinder|kettle|mug|tumbler|merch|subscription box/i.test(text)) {
    return false;
  }

  return /coffee|bean|roast|espresso|ethiopia|colombia|kenya|brazil|sumatra|guatemala/i.test(
    text,
  );
}

function isWholeBean(variant: ShopifyVariant, productTitle: string) {
  const grind = variant.options?.find((option) =>
    /grind|form|type|style/i.test(option.name ?? ""),
  )?.label;
  if (grind && /whole/i.test(grind)) {
    return true;
  }
  if (grind && /ground|drip|espresso grind/i.test(grind)) {
    return false;
  }

  const title = `${productTitle} ${variant.title ?? ""}`;
  if (/whole\s*beans?/i.test(title)) {
    return true;
  }
  if (/pre-?ground|\bground coffee\b/i.test(title) && !/whole/i.test(title)) {
    return false;
  }

  return true;
}

function pickVariant(product: ShopifyProduct) {
  const variants = (product.variants ?? []).filter(
    (variant) => variant.availability?.available !== false,
  );
  const whole = variants.find((variant) =>
    isWholeBean(variant, product.title ?? ""),
  );
  return whole ?? variants[0] ?? null;
}

function toCandidate(product: ShopifyProduct, local: boolean): CatalogCandidate | null {
  const variant = pickVariant(product);
  const title = asText(product.title) || asText(variant?.title);
  const description =
    asText(product.description?.plain) ||
    asText(variant?.description?.plain) ||
    title;
  const roasterName =
    asText(variant?.seller?.name) ||
    brandFromSpecs(product.metadata?.tech_specs) ||
    "a nearby roaster";
  const buyUrl =
    asText(variant?.url) ||
    asText(variant?.checkout_url) ||
    asText(variant?.seller?.url);
  const blob = `${title} ${description} ${roasterName}`;

  if (!title || !buyUrl || !looksLikeCoffeeBag(blob)) {
    return null;
  }

  return {
    id: asText(product.id) || asText(variant?.id) || `${roasterName}:${title}`,
    roasterName,
    productName: title,
    description,
    imageUrl: firstImage(variant?.media) || firstImage(product.media),
    buyUrl,
    sellerUrl: asText(variant?.seller?.url) || null,
    websiteUrl: homepageFromUrl(asText(variant?.seller?.url) || null),
    local,
    roasterLocation: null,
  };
}

async function searchCatalog(
  query: string,
  country: string,
  intent: string,
  local: boolean,
): Promise<CatalogCandidate[]> {
  let response: Response;
  try {
    response = await fetch(SHOPIFY_MCP, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "tools/call",
        id: 1,
        params: {
          name: "search_catalog",
          arguments: {
            meta: {
              "ucp-agent": { profile: AGENT_PROFILE },
            },
            catalog: {
              query,
              filters: {
                available: true,
                ships_to: { country },
              },
              context: {
                address_country: country,
                intent,
              },
              pagination: { limit: 8 },
            },
          },
        },
      }),
      cache: "no-store",
    });
  } catch (cause) {
    throw new Error(`[shopify catalog] ${formatCause(cause)}`);
  }

  const data = (await response.json()) as ShopifyMcpResponse;
  if (!response.ok) {
    throw new Error(
      `[shopify catalog] HTTP ${response.status}: ${data.error?.message || "search failed"}`,
    );
  }

  const products = data.result?.structuredContent?.products ?? [];
  return products
    .map((product) => toCandidate(product, local))
    .filter((candidate): candidate is CatalogCandidate => candidate !== null);
}

export function uniqueCandidates(candidates: CatalogCandidate[]) {
  const seen = new Set<string>();
  const unique: CatalogCandidate[] = [];

  for (const candidate of candidates) {
    if (isChainShop(candidate.roasterName)) {
      continue;
    }
    const key = `${candidate.roasterName.toLowerCase()}::${candidate.productName.toLowerCase()}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    unique.push(candidate);
  }

  return unique;
}

export async function searchShopifyCoffee({
  city,
  attributes,
  localRoasters,
}: {
  city: City;
  attributes: CoffeeAttributes;
  localRoasters: string[];
}): Promise<CatalogCandidate[]> {
  const country = countryToIso(city.country);
  const notes = attributes.flavorNotes.slice(0, 3).join(" ");
  const intent = `Specialty whole-bean coffee for someone near ${city.label}. Prefer ${attributes.roastLevel} roast, ${attributes.processing} process, ${attributes.origin} origin, notes like ${notes}.`;

  const queries = [
    {
      query: `${attributes.origin} ${attributes.processing} ${attributes.roastLevel} whole bean coffee ${notes}`,
      local: false,
    },
    {
      query: `${city.name} coffee roaster whole bean ${attributes.roastLevel}`,
      local: true,
    },
    ...localRoasters.map((name) => ({
      query: `${name} whole bean coffee`,
      local: true,
    })),
  ];

  const results = await Promise.allSettled(
    queries.map(({ query, local }) =>
      searchCatalog(query, country, intent, local),
    ),
  );

  const merged: CatalogCandidate[] = [];
  for (const result of results) {
    if (result.status === "fulfilled") {
      merged.push(...result.value);
    }
  }

  const localNames = new Set(localRoasters.map((name) => name.toLowerCase()));
  for (const candidate of merged) {
    if (localNames.has(candidate.roasterName.toLowerCase())) {
      candidate.local = true;
    }
  }

  return uniqueCandidates(merged);
}

const FLAVOR_HINTS: Record<TasteProfile["flavor"], string> = {
  fruity: "Ethiopia natural light roast fruity whole bean coffee",
  balanced: "Colombia washed medium roast whole bean coffee",
  bold: "dark roast espresso whole bean chocolate",
  funky: "anaerobic natural experimental whole bean coffee",
};

function adventureHint(adventure: TasteProfile["adventure"]) {
  if (adventure === "scared") {
    return "popular classic crowd favorite whole bean coffee";
  }
  if (adventure === "curious") {
    return "specialty whole bean coffee washed natural";
  }
  return "experimental exotic natural anaerobic whole bean coffee";
}

export async function searchShopifyForProfile({
  city,
  profile,
  localRoasters,
  includeProfileQueries = true,
  includeLocalQueries = true,
  debug,
}: {
  city: City;
  profile?: TasteProfile | null;
  localRoasters: string[];
  includeProfileQueries?: boolean;
  includeLocalQueries?: boolean;
  debug?: MatchDebug;
}): Promise<CatalogCandidate[]> {
  const country = countryToIso(city.country);
  const labels = profile ? describeTasteProfile(profile) : null;
  const intent = labels
    ? `Specialty whole-bean coffee for someone near ${city.label} who likes ${labels.flavor}, brews ${labels.brewMethod}, and said ${labels.adventure}.`
    : `Specialty whole-bean coffee from roasters near ${city.label}.`;

  const queries = [
    ...(includeProfileQueries && profile
      ? [
          { query: FLAVOR_HINTS[profile.flavor], local: false },
          { query: adventureHint(profile.adventure), local: false },
          {
            query: `${city.name} coffee roaster whole bean ${profile.flavor}`,
            local: true,
          },
        ]
      : []),
    ...(includeLocalQueries
      ? localRoasters.map((name) => ({
          query: `${name} whole bean coffee`,
          local: true,
        }))
      : []),
  ];

  if (queries.length === 0) {
    if (debug) {
      debugNote(debug, "shopify catalog", "skipped (no roaster names)");
    }
    return [];
  }

  const results = await Promise.allSettled(
    queries.map(({ query, local }) =>
      searchCatalog(query, country, intent, local),
    ),
  );

  const merged: CatalogCandidate[] = [];
  const failures: string[] = [];
  for (const result of results) {
    if (result.status === "fulfilled") {
      merged.push(...result.value);
    } else {
      failures.push(formatCause(result.reason));
    }
  }

  if (debug) {
    const unique = uniqueCandidates(merged);
    const failNote = failures.length
      ? `; ${failures.length} failed${failures[0] ? ` (${failures[0]})` : ""}`
      : "";
    debugNote(
      debug,
      "shopify catalog",
      `${queries.length} queries, ${unique.length} unique bags${failNote}`,
    );
  }

  const localNames = new Set(localRoasters.map((name) => name.toLowerCase()));
  for (const candidate of merged) {
    if (localNames.has(candidate.roasterName.toLowerCase())) {
      candidate.local = true;
    }
  }

  return uniqueCandidates(merged);
}

export function keepNearbyCandidates(
  candidates: CatalogCandidate[],
  roasters: LocalRoaster[],
) {
  const roasterByBag = new Map<CatalogCandidate, LocalRoaster>();
  for (const roaster of roasters) {
    for (const bag of bagsFromSameSeller(roaster.name, candidates)) {
      if (!roasterByBag.has(bag)) {
        roasterByBag.set(bag, roaster);
      }
    }
  }

  return uniqueCandidates(
    candidates.filter((candidate) => {
      const nearby = roasterByBag.get(candidate);
      if (!nearby || isChainShop(candidate.roasterName)) {
        return false;
      }
      candidate.local = true;
      if (nearby.location) {
        candidate.roasterLocation = nearby.location;
      }
      if (nearby.websiteUrl) {
        candidate.websiteUrl = nearby.websiteUrl;
      }
      return true;
    }),
  );
}
