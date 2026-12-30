import { omitChainShops } from "@/lib/chain-shops";
import type { LocalRoaster } from "@/lib/local-roasters";
import { findNearbyCoffeeOptions } from "@/lib/nearby-search";
import { bagsFromSameSeller } from "@/lib/seller-match";
import type { CatalogCandidate } from "@/lib/shopify-catalog";
import type { City, CoffeeRecommendation, LocalDirectoryRoaster } from "@/lib/types";

function stripHtml(value: string) {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function bagFromCandidate(candidate: CatalogCandidate): CoffeeRecommendation {
  const plain = stripHtml(candidate.description);
  return {
    id: candidate.id,
    roasterName: candidate.roasterName,
    productName: candidate.productName,
    description:
      plain.split(/(?<=\.)\s+/)[0] ||
      `${candidate.productName} is a whole-bean bag from ${candidate.roasterName}.`,
    rationale: "",
    imageUrl: candidate.imageUrl,
    buyUrl: candidate.buyUrl,
    source: "shopify",
    roasterLocation: candidate.roasterLocation,
    websiteUrl: candidate.websiteUrl,
  };
}

function roasterId(name: string, index: number) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || `roaster-${index}`;
}

export function groupDirectory({
  city,
  roasters,
  candidates,
}: {
  city: City;
  roasters: LocalRoaster[];
  candidates: CatalogCandidate[];
}): LocalDirectoryRoaster[] {
  const usedBagIds = new Set<string>();
  const shops = omitChainShops(roasters, (roaster) => roaster.name);

  return shops.flatMap((roaster, index) => {
    const bags = bagsFromSameSeller(roaster.name, candidates)
      .filter((candidate) => !usedBagIds.has(candidate.id))
      .map((candidate) => {
        usedBagIds.add(candidate.id);
        return bagFromCandidate(candidate);
      });

    const mapped =
      Math.abs(roaster.latitude - city.latitude) > 0.0001 ||
      Math.abs(roaster.longitude - city.longitude) > 0.0001;

    if (bags.length === 0) {
      return [];
    }

    return [{
      id: roasterId(roaster.name, index),
      roasterName: roaster.name,
      location: roaster.location,
      websiteUrl: roaster.websiteUrl,
      distanceMiles: mapped ? roaster.distanceMiles : null,
      latitude: roaster.latitude,
      longitude: roaster.longitude,
      bags,
    }];
  });
}

export async function loadCityRoasterDirectory({
  city,
}: {
  city: City;
}): Promise<LocalDirectoryRoaster[]> {
  const nearby = await findNearbyCoffeeOptions({ city });
  return groupDirectory({
    city,
    roasters: nearby.roasters,
    candidates: nearby.candidates,
  });
}
