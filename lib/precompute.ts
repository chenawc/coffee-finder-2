import { AVAILABLE_CITIES } from "@/lib/available-cities";
import { completeMatch } from "@/lib/complete-match";
import { formatCause } from "@/lib/match-debug";
import {
  evictCityInventory,
  evictMatchResult,
} from "@/lib/match-cache";
import { findNearbyCoffeeOptions } from "@/lib/nearby-search";
import {
  LIKELY_PROFILE_COVERAGE,
  TOTAL_TASTE_PROFILES,
  likelyTasteProfiles,
} from "@/lib/likely-profiles";
import type { City } from "@/lib/types";

export type PrecomputePhase =
  | "idle"
  | "inventory"
  | "combos"
  | "done"
  | "error";

export interface PrecomputeStatus {
  running: boolean;
  phase: PrecomputePhase;
  message: string;
  citiesDone: number;
  citiesTotal: number;
  combosDone: number;
  combosTotal: number;
  startedAt: number | null;
  finishedAt: number | null;
  error: string | null;
}

type PrecomputeJob = "all" | "inventory" | "combos";

const globalForPrecompute = globalThis as typeof globalThis & {
  __coffeeFinderPrecompute?: PrecomputeStatus;
};

function emptyStatus(): PrecomputeStatus {
  return {
    running: false,
    phase: "idle",
    message: "not started",
    citiesDone: 0,
    citiesTotal: AVAILABLE_CITIES.length,
    combosDone: 0,
    combosTotal: 0,
    startedAt: null,
    finishedAt: null,
    error: null,
  };
}

export function getPrecomputeStatus(): PrecomputeStatus {
  return { ...(globalForPrecompute.__coffeeFinderPrecompute ?? emptyStatus()) };
}

function setStatus(patch: Partial<PrecomputeStatus>) {
  const current = globalForPrecompute.__coffeeFinderPrecompute ?? emptyStatus();
  globalForPrecompute.__coffeeFinderPrecompute = { ...current, ...patch };
}

function cities(): City[] {
  return AVAILABLE_CITIES.map((option) => option.city);
}

async function precomputeInventory() {
  const list = cities();
  setStatus({
    phase: "inventory",
    message: "warming shops and bags",
    citiesDone: 0,
    citiesTotal: list.length,
  });

  for (const [index, city] of list.entries()) {
    setStatus({
      message: `warming shops and bags for ${city.name}`,
    });
    console.log(`[precompute] inventory ${city.label}`);
    await evictCityInventory(city);
    await findNearbyCoffeeOptions({ city });
    setStatus({ citiesDone: index + 1 });
  }
}

async function precomputeCombos() {
  const list = cities();
  const profiles = likelyTasteProfiles(LIKELY_PROFILE_COVERAGE);
  const total = list.length * profiles.length;
  setStatus({
    phase: "combos",
    message: "warming likely quiz combos",
    combosDone: 0,
    combosTotal: total,
  });
  console.log(
    `[precompute] ${profiles.length}/${TOTAL_TASTE_PROFILES} likely profiles × ${list.length} cities`,
  );

  let done = 0;
  for (const city of list) {
    for (const profile of profiles) {
      setStatus({
        message: `warming ${city.name} ${profile.flavor}/${profile.brewMethod}/${profile.milk}/${profile.adventure}`,
      });
      try {
        await evictMatchResult(city, profile);
        await completeMatch({ city, profile, force: true });
      } catch (cause) {
        console.error(
          `[precompute] combo failed ${city.name} ${profile.flavor}/${profile.brewMethod}/${profile.milk}/${profile.adventure}`,
          formatCause(cause),
        );
      }
      done += 1;
      setStatus({ combosDone: done });
    }
  }
}

export async function runMonthlyPrecompute(job: PrecomputeJob = "all") {
  if (getPrecomputeStatus().running) {
    return getPrecomputeStatus();
  }

  const profiles = likelyTasteProfiles(LIKELY_PROFILE_COVERAGE);
  setStatus({
    running: true,
    phase: job === "combos" ? "combos" : "inventory",
    message: "starting",
    citiesDone: 0,
    citiesTotal: AVAILABLE_CITIES.length,
    combosDone: 0,
    combosTotal:
      job === "inventory" ? 0 : AVAILABLE_CITIES.length * profiles.length,
    startedAt: Date.now(),
    finishedAt: null,
    error: null,
  });

  try {
    if (job === "all" || job === "inventory") {
      await precomputeInventory();
    }
    if (job === "all" || job === "combos") {
      await precomputeCombos();
    }
    setStatus({
      running: false,
      phase: "done",
      message: "precompute finished",
      finishedAt: Date.now(),
    });
    console.log("[precompute] finished");
  } catch (cause) {
    const message = formatCause(cause);
    setStatus({
      running: false,
      phase: "error",
      message,
      error: message,
      finishedAt: Date.now(),
    });
    console.error("[precompute] failed", message);
  }

  return getPrecomputeStatus();
}

export function isPrecomputeJob(value: unknown): value is PrecomputeJob {
  return value === "all" || value === "inventory" || value === "combos";
}
