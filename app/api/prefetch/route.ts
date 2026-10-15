import { isAllowedCity } from "@/lib/allowed-cities";
import { findNearbyCoffeeOptions } from "@/lib/nearby-search";
import { PUBLIC_ERRORS } from "@/lib/public-error";
import { scheduleBackground } from "@/lib/swr-cache";
import type { City } from "@/lib/types";

export const dynamic = "force-dynamic";

function isCity(value: unknown): value is City {
  if (!value || typeof value !== "object") {
    return false;
  }

  const city = value as Partial<City>;
  return (
    typeof city.id === "string" &&
    typeof city.name === "string" &&
    typeof city.country === "string" &&
    typeof city.label === "string" &&
    typeof city.latitude === "number" &&
    typeof city.longitude === "number"
  );
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ error: PUBLIC_ERRORS.lostAnswers }, { status: 400 });
  }

  const { city } = body as { city?: unknown };
  if (!isCity(city)) {
    return Response.json({ error: PUBLIC_ERRORS.lostAnswers }, { status: 400 });
  }
  if (!isAllowedCity(city)) {
    return Response.json(
      { error: PUBLIC_ERRORS.cityUnavailable },
      { status: 403 },
    );
  }

  scheduleBackground(async () => {
    await findNearbyCoffeeOptions({ city });
  });

  return Response.json({ ok: true });
}
