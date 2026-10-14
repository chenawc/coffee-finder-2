import { matchAndPickWithGemini } from "@/lib/gemini-complete";
import {
  enrichLocalRoasterPicks,
  leftoverRoasterCandidates,
} from "@/lib/local-roaster-picks";
import {
  matchResultCacheKey,
  peekMatchResult,
  scheduleBackground,
  writeMatchResult,
  type CachedMatchResult,
} from "@/lib/match-cache";
import { formatCause, logMatchSection } from "@/lib/match-debug";
import { PUBLIC_ERRORS } from "@/lib/public-error";
import {
  MATCH_PROGRESS_STEPS,
  type MatchProgressId,
} from "@/lib/match-progress";
import { findNearbyCoffeeOptions } from "@/lib/nearby-search";
import { fillRoasterLocations } from "@/lib/roaster-location";
import { loadOnce } from "@/lib/swr-cache";
import type {
  City,
  TasteProfile,
} from "@/lib/types";

async function replayMatchProgress(
  onProgress?: (step: MatchProgressId) => void | Promise<void>,
) {
  for (const step of MATCH_PROGRESS_STEPS) {
    await onProgress?.(step.id);
  }
}

async function runLiveMatch({
  city,
  profile,
  onProgress,
}: {
  city: City;
  profile: TasteProfile;
  onProgress?: (step: MatchProgressId) => void | Promise<void>;
}): Promise<CachedMatchResult> {
  const debug: string[] = [];

  try {
    const { roasters, candidates } = await findNearbyCoffeeOptions({
      city,
      profile,
      debug,
      onProgress,
    });

    if (candidates.length === 0) {
      console.error("[match debug]", debug.join("\n"));
      throw new Error(PUBLIC_ERRORS.noBags);
    }

    const leftoverPool = leftoverRoasterCandidates(roasters, candidates);
    await onProgress?.("taste");
    const result = await matchAndPickWithGemini({
      city,
      profile,
      candidates,
      localRoasters: roasters.map((roaster) => roaster.name),
      unmatchedLocal: leftoverPool,
    });
    logMatchSection(
      "gemini ranked bags (best match first)",
      result.recommendations.map(
        (pick) => `${pick.roasterName} — ${pick.productName}`,
      ),
    );
    logMatchSection(
      "gemini ranked leftover roasters (shops not in the top bags)",
      result.localRoasters.map(
        (pick) =>
          `${pick.roasterName}${pick.location ? ` — ${pick.location}` : ""}`,
      ),
    );

    await onProgress?.("details");
    return {
      match: result.match,
      recommendations: await fillRoasterLocations(
        result.recommendations,
        city,
      ),
      localRoasters: await enrichLocalRoasterPicks(result.localRoasters, city),
    };
  } catch (cause) {
    console.error("[match]", formatCause(cause));
    if (debug.length > 0) {
      console.error("[match debug]", debug.join("\n"));
    }
    const message = formatCause(cause);
    if (message === PUBLIC_ERRORS.noBags) {
      throw new Error(PUBLIC_ERRORS.noBags);
    }
    throw new Error(PUBLIC_ERRORS.generic);
  }
}

function refreshMatchResult(city: City, profile: TasteProfile) {
  const key = matchResultCacheKey(city, profile);
  scheduleBackground(async () => {
    try {
      const result = await loadOnce(key, () => runLiveMatch({ city, profile }));
      await writeMatchResult(city, profile, result);
      console.log(`[cache] refreshed match ${key}`);
    } catch (cause) {
      const message = formatCause(cause).split("\n")[0];
      console.log(`[cache] kept stale match (${message})`);
    }
  });
}

export async function completeMatch({
  city,
  profile,
  onProgress,
}: {
  city: City;
  profile: TasteProfile;
  onProgress?: (step: MatchProgressId) => void | Promise<void>;
}): Promise<CachedMatchResult> {
  const cached = await peekMatchResult(city, profile);
  if (cached.value) {
    logMatchSection(`match cache (${city.label})`, [
      `${cached.status} · ${profile.flavor}/${profile.brewMethod}/${profile.milk}/${profile.adventure}`,
    ]);
    if (cached.status === "stale") {
      refreshMatchResult(city, profile);
    }
    await replayMatchProgress(onProgress);
    return structuredClone(cached.value);
  }

  const result = await runLiveMatch({ city, profile, onProgress });
  await writeMatchResult(city, profile, result);
  logMatchSection(`match cache (${city.label})`, [
    `stored · ${profile.flavor}/${profile.brewMethod}/${profile.milk}/${profile.adventure}`,
  ]);
  return result;
}
