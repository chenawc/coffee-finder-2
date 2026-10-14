import type { LocalRoaster } from "@/lib/local-roasters";
import { sanitizeHttpUrl } from "@/lib/local-roasters";
import { namesSimilar } from "@/lib/roaster-location";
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
  return roasters.map((roaster, index) => ({
    ...roaster,
    id: `lr-${index}`,
    hasCatalogBags: catalog.some((item) =>
      namesSimilar(item.roasterName, roaster.name),
    ),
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

async function fetchOpenGraphImage(pageUrl: string) {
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

    const html = (await response.text()).slice(0, 80_000);
    const image =
      metaContent(html, "og:image") ||
      metaContent(html, "og:image:url") ||
      metaContent(html, "twitter:image");
    return sanitizeHttpUrl(image ? new URL(image, response.url).toString() : null);
  } catch {
    return null;
  }
}

async function lookupNominatimExtras(name: string, city: City) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", `${name} coffee roaster ${city.name}`);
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
      return { websiteUrl: null, imageUrl: null };
    }

    const rows = (await response.json()) as Array<{
      extratags?: Record<string, string>;
    }>;
    const tags = rows[0]?.extratags;
    return {
      websiteUrl: sanitizeHttpUrl(
        tags?.website || tags?.["contact:website"] || null,
      ),
      imageUrl: sanitizeHttpUrl(tags?.image || null),
    };
  } catch {
    return { websiteUrl: null, imageUrl: null };
  }
}

async function lookupWikimediaImage(name: string, city: City) {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("format", "json");
  url.searchParams.set("origin", "*");
  url.searchParams.set("list", "search");
  url.searchParams.set("srnamespace", "6");
  url.searchParams.set("srlimit", "1");
  url.searchParams.set("srsearch", `${name} coffee ${city.name}`);

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "coffee-finder/0.1 (roaster photo lookup)",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as {
      query?: { search?: Array<{ title?: string }> };
    };
    const title = data.query?.search?.[0]?.title?.replace(/^File:/i, "").trim();
    if (!title) {
      return null;
    }
    return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(title)}?width=640`;
  } catch {
    return null;
  }
}

export async function enrichLocalRoasterPicks(
  picks: LocalRoasterRecommendation[],
  city: City,
): Promise<LocalRoasterRecommendation[]> {
  return Promise.all(
    picks.map(async (pick) => {
      let websiteUrl = pick.websiteUrl;
      let imageUrl = pick.imageUrl;

      if (!websiteUrl || !imageUrl) {
        const extras = await lookupNominatimExtras(pick.roasterName, city);
        websiteUrl = websiteUrl || extras.websiteUrl;
        imageUrl = imageUrl || extras.imageUrl;
      }

      if (!imageUrl && websiteUrl) {
        imageUrl = await fetchOpenGraphImage(websiteUrl);
      }

      if (!imageUrl) {
        imageUrl = await lookupWikimediaImage(pick.roasterName, city);
      }

      return {
        ...pick,
        websiteUrl,
        imageUrl,
      };
    }),
  );
}
