function isPlaceholderUrl(url: unknown) {
  if (typeof url !== "string" || !url) {
    return false;
  }
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "example.com" || host.endsWith(".example.com");
  } catch {
    return false;
  }
}

export function isPlaceholderShopName(value: unknown) {
  if (typeof value !== "string") {
    return false;
  }
  return /hitville|cacheville|staleville|swrville|cache roasters|stale roasters|leftover cache shop/i.test(
    value,
  );
}

function isPlaceholderCopy(value: unknown) {
  if (typeof value !== "string") {
    return false;
  }
  return /cache test|cached peach lot|test bag served from cache|stale cached|cached while city-50/i.test(
    value,
  );
}

export function isPlaceholderRecommendation(rec: {
  id?: string;
  buyUrl?: string;
  roasterName?: string;
  productName?: string;
  description?: string;
  rationale?: string;
}) {
  return (
    rec.id === "hit-bag" ||
    rec.id === "cache-bag-1" ||
    rec.id === "stale-bag-1" ||
    isPlaceholderUrl(rec.buyUrl) ||
    isPlaceholderShopName(rec.roasterName) ||
    isPlaceholderShopName(rec.productName) ||
    isPlaceholderCopy(rec.productName) ||
    isPlaceholderCopy(rec.description) ||
    isPlaceholderCopy(rec.rationale)
  );
}

export function isPlaceholderLocalRoaster(roaster: {
  id?: string;
  roasterName?: string;
  websiteUrl?: string | null;
  description?: string;
  rationale?: string;
}) {
  return (
    roaster.id === "cache-shop-1" ||
    isPlaceholderUrl(roaster.websiteUrl) ||
    isPlaceholderShopName(roaster.roasterName) ||
    isPlaceholderCopy(roaster.description) ||
    isPlaceholderCopy(roaster.rationale)
  );
}

export function hasPlaceholderRecommendations(
  recs: Parameters<typeof isPlaceholderRecommendation>[0][] | null | undefined,
) {
  return Boolean(recs?.some(isPlaceholderRecommendation));
}

export function isPlaceholderTasteMatch(match: { summary?: string } | null | undefined) {
  if (!match?.summary) {
    return false;
  }
  return /cached cup|cached while city-50|stale-while-revalidate|testing stale/i.test(
    match.summary,
  );
}
