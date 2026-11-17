import { omitChainShops } from "@/lib/chain-shops";
import { pickBagsAndLeftoversWithGemini } from "@/lib/gemini-complete";
import { matchTasteWithGemini } from "@/lib/gemini-match";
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
import type { City, TasteMatch, TasteProfile } from "@/lib/types";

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
  onMatch,
}: {
  city: City;
  profile: TasteProfile;
  onProgress?: (step: MatchProgressId) => void | Promise<void>;
  onMatch?: (match: TasteMatch) => void | Promise<void>;
}): Promise<CachedMatchResult> {
  const debug: string[] = [];

  try {
    const tastePromise = matchTasteWithGemini(profile).then(async (match) => {
      await onMatch?.(match);
      return match;
    });
    const nearbyPromise = findNearbyCoffeeOptions({
      city,
      profile,
      debug,
      onProgress,
    });

    const [match, nearby] = await Promise.all([tastePromise, nearbyPromise]);
    const roasters = omitChainShops(nearby.roasters, (roaster) => roaster.name);
    const candidates = omitChainShops(
      nearby.candidates,
      (candidate) => candidate.roasterName,
    );

    if (candidates.length === 0) {
      console.error("[match debug]", debug.join("\n"));
      throw new Error(PUBLIC_ERRORS.noBags);
    }

    const leftoverPool = leftoverRoasterCandidates(roasters, candidates);
    await onProgress?.("taste");
    const picked = await pickBagsAndLeftoversWithGemini({
      city,
      profile,
      match,
      candidates,
      localRoasters: roasters.map((roaster) => roaster.name),
      unmatchedLocal: leftoverPool,
    });
    logMatchSection(
      "gemini ranked bags (best match first)",
      picked.recommendations.map(
        (pick) => `${pick.roasterName} — ${pick.productName}`,
      ),
    );
    logMatchSection(
      "gemini ranked leftover roasters (shops not in the top bags)",
      picked.localRoasters.map(
        (pick) =>
          `${pick.roasterName}${pick.location ? ` — ${pick.location}` : ""}`,
      ),
    );

    await onProgress?.("details");
    const [locatedBags, locatedLocals] = await Promise.all([
      fillRoasterLocations(picked.recommendations, city),
      enrichLocalRoasterPicks(picked.localRoasters, city),
    ]);
    const recommendations = omitChainShops(
      locatedBags,
      (rec) => rec.roasterName,
    );
    const localRoasters = omitChainShops(
      locatedLocals,
      (roaster) => roaster.roasterName,
    );
    if (recommendations.length === 0) {
      throw new Error(PUBLIC_ERRORS.noBags);
    }
    return {
      match,
      recommendations,
      localRoasters,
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
  onMatch,
  force = false,
}: {
  city: City;
  profile: TasteProfile;
  onProgress?: (step: MatchProgressId) => void | Promise<void>;
  onMatch?: (match: TasteMatch) => void | Promise<void>;
  force?: boolean;
}): Promise<CachedMatchResult> {
  if (!force) {
    const cached = await peekMatchResult(city, profile);
    if (cached.value) {
      logMatchSection(`match cache (${city.label})`, [
        `${cached.status} · ${profile.flavor}/${profile.brewMethod}/${profile.milk}/${profile.adventure}`,
      ]);
      if (cached.status === "stale") {
        refreshMatchResult(city, profile);
      }
      await onMatch?.(cached.value.match);
      await replayMatchProgress(onProgress);
      return structuredClone(cached.value);
    }
  }

  const result = await runLiveMatch({ city, profile, onProgress, onMatch });
  await writeMatchResult(city, profile, result);
  logMatchSection(`match cache (${city.label})`, [
    `stored · ${profile.flavor}/${profile.brewMethod}/${profile.milk}/${profile.adventure}`,
  ]);
  return result;
}
