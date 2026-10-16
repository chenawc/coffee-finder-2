import { omitChainShops } from "@/lib/chain-shops";
import {
  expandRecommendations,
  fallbackRecommendations,
  rankCatalogWithGemini,
} from "@/lib/gemini-recommend";
import { findNearbyCoffeeOptions } from "@/lib/nearby-search";
import { fillRoasterLocations } from "@/lib/roaster-location";
import type {
  City,
  CoffeeRecommendation,
  TasteMatch,
  TasteProfile,
} from "@/lib/types";

export async function recommendCoffees({
  city,
  profile,
  match,
}: {
  city: City;
  profile: TasteProfile;
  match: TasteMatch;
}): Promise<CoffeeRecommendation[]> {
  const nearby = await findNearbyCoffeeOptions({
    city,
    profile,
  });
  const roasters = omitChainShops(nearby.roasters, (roaster) => roaster.name);
  const candidates = omitChainShops(
    nearby.candidates,
    (candidate) => candidate.roasterName,
  );

  if (candidates.length === 0) {
    throw new Error("no bags popped up nearby. try another city?");
  }

  const localNames = roasters.map((roaster) => roaster.name);
  const recommendations =
    candidates.length <= 3
      ? fallbackRecommendations(candidates, match)
      : await rankCatalogWithGemini({
          city,
          profile,
          match,
          candidates,
          localRoasters: localNames,
        });

  return omitChainShops(
    await fillRoasterLocations(
      expandRecommendations(recommendations, candidates, match),
      city,
    ),
    (rec) => rec.roasterName,
  );
}
