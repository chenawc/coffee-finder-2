import { isChainShop } from "@/lib/chain-shops";
import type { LocalRoaster } from "@/lib/local-roasters";
import { sanitizeHttpUrl } from "@/lib/local-roasters";
import { namesSimilar } from "@/lib/roaster-location";
import { bagsFromSameSeller } from "@/lib/seller-match";
import type {
  City,
  LocalRoasterRecommendation,
  TasteMatch,
} from "@/lib/types";

export const LOCAL_ROASTER_PICK_COUNT = 5;

export interface LocalRoasterCandidate extends LocalRoaster {
  id: string;
  hasCatalogBags: boolean;
}

export function leftoverRoasterCandidates(
  roasters: LocalRoaster[],
  catalog: { roasterName: string }[],
): LocalRoasterCandidate[] {
  return roasters
    .filter((roaster) => !isChainShop(roaster.name))
    .map((roaster, index) => ({
      ...roaster,
      id: `lr-${index}`,
      hasCatalogBags: bagsFromSameSeller(roaster.name, catalog).length > 0,
    }));
}

export function excludePickedRoasters(
  pool: LocalRoasterCandidate[],
  picked: { roasterName: string }[],
): LocalRoasterCandidate[] {
  return pool.filter(
    (roaster) =>
      !picked.some((item) => namesSimilar(item.roasterName, roaster.name)),
  );
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function recommendationFromCandidate(
  candidate: LocalRoasterCandidate,
  match: TasteMatch,
  description?: string,
  rationale?: string,
): LocalRoasterRecommendation {
  const notes = match.attributes.flavorNotes.slice(0, 2).join(" and ");

  return {
    id: candidate.id,
    roasterName: candidate.name,
    location: candidate.location,
    description:
      description ||
      `${candidate.name} is a nearby roaster${
        candidate.location ? ` in ${candidate.location}` : ""
      }.`,
    rationale:
      rationale ||
      (notes
        ? `they roast in a ${match.attributes.roastLevel} ${notes} lane that fits what u like.`
        : "this shop lines up with the vibe we mapped for u."),
    imageUrl: candidate.imageUrl,
    websiteUrl: candidate.websiteUrl,
  };
}

export function fallbackLocalRoasters(
  pool: LocalRoasterCandidate[],
  match: TasteMatch,
): LocalRoasterRecommendation[] {
  const withSites = pool.filter((roaster) => roaster.websiteUrl);
  const withoutSites = pool.filter((roaster) => !roaster.websiteUrl);
  return [...withSites, ...withoutSites]
    .slice(0, LOCAL_ROASTER_PICK_COUNT)
    .map((candidate) => recommendationFromCandidate(candidate, match));
}

export function parseLocalRoasterPicks(
  raw: string,
  pool: LocalRoasterCandidate[],
  match: TasteMatch,
): LocalRoasterRecommendation[] {
  const parsed = JSON.parse(raw) as { localRoasters?: unknown };
  const picks = Array.isArray(parsed.localRoasters)
    ? parsed.localRoasters
    : [];
  const byId = new Map(pool.map((candidate) => [candidate.id, candidate]));
  const used = new Set<string>();
  const recommendations: LocalRoasterRecommendation[] = [];

  for (const pick of picks) {
    if (!pick || typeof pick !== "object") {
      continue;
    }
    const row = pick as Record<string, unknown>;
    const candidate = byId.get(asString(row.id));
    if (!candidate || used.has(candidate.id)) {
      continue;
    }
    used.add(candidate.id);
    recommendations.push(
      recommendationFromCandidate(
        candidate,
        match,
        asString(row.description),
        asString(row.rationale),
      ),
    );
    if (recommendations.length === LOCAL_ROASTER_PICK_COUNT) {
      break;
    }
  }

  if (recommendations.length === 0) {
    return fallbackLocalRoasters(pool, match);
  }

  return recommendations;
}

function isPrivateHostname(hostname: string) {
  const host = hostname.toLowerCase();
  return (
    host === "localhost" ||
    host.endsWith(".local") ||
    host === "0.0.0.0" ||
    host === "127.0.0.1" ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host.startsWith("169.254.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  );
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function publicImageUrl(raw: string, base: string) {
  try {
    const url = new URL(raw, base);
    if (url.protocol === "http:") {
      url.protocol = "https:";
    }
    if (url.protocol !== "https:" || isPrivateHostname(url.hostname)) {
      return null;
    }
    const path = url.pathname.toLowerCase();
    if (
      path.includes("favicon") ||
      path.includes("apple-touch-icon") ||
      /\/icon[_-]/.test(path)
    ) {
      return null;
    }
    return sanitizeHttpUrl(url.toString());
  } catch {
    return null;
  }
}

function metaContent(html: string, property: string) {
  const quoted = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${quoted}["'][^>]+content=["']([^"']+)["']`,
      "i",
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${quoted}["']`,
      "i",
    ),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return null;
}

function linkHref(html: string, rel: string) {
  const quoted = rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(
      `<link[^>]+rel=["'][^"']*${quoted}[^"']*["'][^>]+href=["']([^"']+)["']`,
      "i",
    ),
    new RegExp(
      `<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*${quoted}[^"']*["']`,
      "i",
    ),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return null;
}

function jsonLdImage(html: string) {
  const blocks = html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );
  for (const block of blocks) {
    try {
      const data: unknown = JSON.parse(block[1] ?? "");
      const rows = Array.isArray(data) ? data : [data];
      for (const row of rows) {
        if (!row || typeof row !== "object") {
          continue;
        }
        const image = (row as { image?: unknown }).image;
        const raw = Array.isArray(image)
          ? image[0]
          : image && typeof image === "object"
            ? (image as { url?: unknown }).url
            : image;
        if (typeof raw === "string" && raw.trim()) {
          return raw.trim();
        }
      }
    } catch {
      continue;
    }
  }
  return null;
}

async function fetchWebsitePreviewImage(pageUrl: string) {
  try {
    const parsed = new URL(pageUrl);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      isPrivateHostname(parsed.hostname)
    ) {
      return null;
    }

    const response = await fetch(parsed, {
      headers: {
        "User-Agent": "coffee-finder/0.1 (roaster preview)",
        Accept: "text/html",
      },
      cache: "no-store",
      redirect: "follow",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) {
      return null;
    }

    const html = (await response.text()).slice(0, 200_000);
    const image =
      metaContent(html, "og:image") ||
      metaContent(html, "og:image:url") ||
      metaContent(html, "twitter:image") ||
      jsonLdImage(html) ||
      linkHref(html, "image_src");
    return image ? publicImageUrl(image, response.url) : null;
  } catch {
    return null;
  }
}

async function lookupNominatimWebsite(name: string, city: City) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", `${name} ${city.name}`);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");
  url.searchParams.set("extratags", "1");

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "coffee-finder/0.1 (roaster website lookup)",
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      return null;
    }

    const rows = (await response.json()) as Array<{
      extratags?: Record<string, string>;
    }>;
    const tags = rows[0]?.extratags;
    return sanitizeHttpUrl(
      tags?.website || tags?.["contact:website"] || null,
    );
  } catch {
    return null;
  }
}

export async function enrichLocalRoasterPicks(
  picks: LocalRoasterRecommendation[],
  city: City,
): Promise<LocalRoasterRecommendation[]> {
  const withSites: LocalRoasterRecommendation[] = [];
  let nominatimCalls = 0;

  for (const pick of picks) {
    let websiteUrl = pick.websiteUrl;
    if (!websiteUrl) {
      if (nominatimCalls > 0) {
        await wait(1100);
      }
      websiteUrl = await lookupNominatimWebsite(pick.roasterName, city);
      nominatimCalls += 1;
    }
    withSites.push({ ...pick, websiteUrl });
  }

  return Promise.all(
    withSites.map(async (pick) => ({
      ...pick,
      imageUrl: pick.websiteUrl
        ? await fetchWebsitePreviewImage(pick.websiteUrl)
        : pick.imageUrl,
    })),
  );
}
