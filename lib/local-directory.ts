import { omitChainShops } from "@/lib/chain-shops";
import type { LocalRoaster } from "@/lib/local-roasters";
import {
  DIRECTORY_PROGRESS_STEPS,
  type MatchProgressId,
} from "@/lib/match-progress";
import { findNearbyCoffeeOptions } from "@/lib/nearby-search";
import { namesSimilar } from "@/lib/roaster-location";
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
    const bags = candidates
      .filter((candidate) => {
        if (usedBagIds.has(candidate.id)) {
          return false;
        }
        return namesSimilar(candidate.roasterName, roaster.name);
      })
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
  onProgress,
}: {
  city: City;
  onProgress?: (step: MatchProgressId) => void | Promise<void>;
}): Promise<LocalDirectoryRoaster[]> {
  const nearby = await findNearbyCoffeeOptions({
    city,
    onProgress,
  });
  return groupDirectory({
    city,
    roasters: nearby.roasters,
    candidates: nearby.candidates,
  });
}

export function directoryProgressMeta(step: MatchProgressId) {
  const index = DIRECTORY_PROGRESS_STEPS.findIndex((entry) => entry.id === step);
  const meta = DIRECTORY_PROGRESS_STEPS[index] ?? DIRECTORY_PROGRESS_STEPS[0];
  return {
    index: Math.max(0, index),
    total: DIRECTORY_PROGRESS_STEPS.length,
    label: meta.label,
  };
}
