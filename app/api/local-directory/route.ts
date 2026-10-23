import { isAllowedCity } from "@/lib/allowed-cities";
import {
  directoryProgressMeta,
  loadCityRoasterDirectory,
} from "@/lib/local-directory";
import { PUBLIC_ERRORS, toPublicError } from "@/lib/public-error";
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

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: unknown) => {
        if (controller.desiredSize === null) {
          return;
        }
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
        } catch {
          // Client disconnected.
        }
      };

      try {
        const roasters = await loadCityRoasterDirectory({
          city,
          onProgress: async (step) => {
            const meta = directoryProgressMeta(step);
            send({
              type: "progress",
              step,
              ...meta,
            });
            await new Promise((resolve) => setTimeout(resolve, 30));
          },
        });
        send({ type: "done", roasters });
      } catch (error) {
        console.error("[local-directory]", error);
        send({ type: "error", error: toPublicError(error) });
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
