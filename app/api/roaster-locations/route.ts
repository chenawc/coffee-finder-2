import { lookupRoasterLocation } from "@/lib/roaster-location";
import type { City } from "@/lib/types";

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

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ locations: {} });
  }

  const { names, city } = body as { names?: unknown; city?: unknown };
  if (!Array.isArray(names)) {
    return Response.json({ locations: {} });
  }

  const unique = [
    ...new Set(
      names.filter((name): name is string => typeof name === "string" && name.trim().length > 0),
    ),
  ].slice(0, 10);

  const near = isCity(city) ? city : null;
  const entries = await Promise.all(
    unique.map(async (name) => {
      const location = await lookupRoasterLocation(name, near);
      return [name, location] as const;
    }),
  );

  return Response.json({ locations: Object.fromEntries(entries) });
}
