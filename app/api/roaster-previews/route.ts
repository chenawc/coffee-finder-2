import { enrichLocalRoasterPicks } from "@/lib/local-roaster-picks";
import type { City, LocalRoasterRecommendation } from "@/lib/types";

function isCity(value: unknown): value is City {
  if (!value || typeof value !== "object") {
    return false;
  }
  const city = value as Partial<City>;
  return (
    typeof city.name === "string" &&
    typeof city.latitude === "number" &&
    typeof city.longitude === "number"
  );
}

function isLocalPick(value: unknown): value is LocalRoasterRecommendation {
  if (!value || typeof value !== "object") {
    return false;
  }
  const roaster = value as Partial<LocalRoasterRecommendation>;
  return (
    typeof roaster.id === "string" &&
    typeof roaster.roasterName === "string" &&
    typeof roaster.description === "string" &&
    typeof roaster.rationale === "string"
  );
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ roasters: [] });
  }

  const { roasters, city } = body as { roasters?: unknown; city?: unknown };
  if (!Array.isArray(roasters) || !isCity(city)) {
    return Response.json({ roasters: [] });
  }

  const picks = roasters.filter(isLocalPick).slice(0, 5);
  const enriched = await enrichLocalRoasterPicks(picks, city);
  return Response.json({ roasters: enriched });
}
