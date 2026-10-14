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
  const { roasters, candidates } = await findNearbyCoffeeOptions({
    city,
    profile,
  });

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

  return fillRoasterLocations(
    expandRecommendations(recommendations, candidates, match),
    city,
  );
}
