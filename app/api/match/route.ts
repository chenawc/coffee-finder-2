import { isAllowedCity } from "@/lib/allowed-cities";
import { completeMatch } from "@/lib/complete-match";
import { peekMatchResult } from "@/lib/match-cache";
import { clientIp, consumeMatchSlot } from "@/lib/match-limit";
import { MATCH_PROGRESS_STEPS } from "@/lib/match-progress";
import { PUBLIC_ERRORS, toPublicError } from "@/lib/public-error";
import type { City, TasteProfile } from "@/lib/types";

export const dynamic = "force-dynamic";

const FLAVORS = new Set(["fruity", "balanced", "bold", "funky"]);
const BREW_METHODS = new Set(["pourover", "espresso", "iced", "unknown"]);
const MILKS = new Set(["yes", "no", "unsure"]);
const ADVENTURES = new Set(["scared", "curious", "yolo"]);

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

function isTasteProfile(value: unknown): value is TasteProfile {
  if (!value || typeof value !== "object") {
    return false;
  }

  const profile = value as Partial<TasteProfile>;
  return (
    typeof profile.flavor === "string" &&
    FLAVORS.has(profile.flavor) &&
    typeof profile.brewMethod === "string" &&
    BREW_METHODS.has(profile.brewMethod) &&
    typeof profile.milk === "string" &&
    MILKS.has(profile.milk) &&
    typeof profile.adventure === "string" &&
    ADVENTURES.has(profile.adventure)
  );
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ error: PUBLIC_ERRORS.lostAnswers }, { status: 400 });
  }

  const { city, profile } = body as { city?: unknown; profile?: unknown };

  if (!isCity(city) || !isTasteProfile(profile)) {
    return Response.json({ error: PUBLIC_ERRORS.lostAnswers }, { status: 400 });
  }

  if (!isAllowedCity(city)) {
    return Response.json(
      { error: PUBLIC_ERRORS.cityUnavailable },
      { status: 403 },
    );
  }

  const cached = await peekMatchResult(city, profile);
  if (!cached.value) {
    const limit = await consumeMatchSlot(clientIp(request));
    if (limit === "limited") {
      return Response.json({ error: PUBLIC_ERRORS.dailyLimit }, { status: 429 });
    }
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
      };

      try {
        const result = await completeMatch({
          city,
          profile,
          onMatch: async (match) => {
            send({ type: "match", match });
          },
          onProgress: async (step) => {
            const index = MATCH_PROGRESS_STEPS.findIndex(
              (entry) => entry.id === step,
            );
            const meta = MATCH_PROGRESS_STEPS[index] ?? MATCH_PROGRESS_STEPS[0];
            send({
              type: "progress",
              step,
              index: Math.max(0, index),
              total: MATCH_PROGRESS_STEPS.length,
              label: meta.label,
            });
            await new Promise((resolve) => setTimeout(resolve, 30));
          },
        });
        send({ type: "done", ...result });
      } catch (error) {
        console.error("[match]", error);
        send({ type: "error", error: toPublicError(error) });
      } finally {
        controller.close();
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
