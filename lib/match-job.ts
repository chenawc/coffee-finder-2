"use client";

import { CLIENT_CACHE_EPOCH } from "@/lib/cache-version";
import { omitChainShops } from "@/lib/chain-shops";
import {
  MATCH_PROGRESS_STEPS,
  matchProgressPercent,
} from "@/lib/match-progress";
import {
  hasPlaceholderRecommendations,
  isPlaceholderLocalRoaster,
  isPlaceholderRecommendation,
  isPlaceholderTasteMatch,
} from "@/lib/placeholder-cache";
import { PUBLIC_ERRORS, toPublicError } from "@/lib/public-error";
import {
  clearMatchResults,
  loadCity,
  loadTasteProfile,
  saveLocalRoasters,
  saveRecommendations,
  saveTasteMatch,
} from "@/lib/storage";
import type {
  City,
  CoffeeRecommendation,
  LocalRoasterRecommendation,
  TasteMatch,
  TasteProfile,
} from "@/lib/types";

interface ProgressEvent {
  type: "progress";
  index: number;
  total: number;
  label: string;
}

interface MatchReadyEvent {
  type: "match";
  match: TasteMatch;
}

interface DoneEvent {
  type: "done";
  match: TasteMatch;
  recommendations: CoffeeRecommendation[];
  localRoasters?: LocalRoasterRecommendation[];
}

interface ErrorEvent {
  type: "error";
  error?: string;
}

type MatchStreamEvent =
  | ProgressEvent
  | MatchReadyEvent
  | DoneEvent
  | ErrorEvent;

export interface MatchJobState {
  key: string | null;
  match: TasteMatch | null;
  recommendations: CoffeeRecommendation[] | null;
  localRoasters: LocalRoasterRecommendation[];
  progress: { percent: number; label: string } | null;
  error: string | null;
  done: boolean;
}

const listeners = new Set<(state: MatchJobState) => void>();

let controller: AbortController | null = null;
let state: MatchJobState = {
  key: null,
  match: null,
  recommendations: null,
  localRoasters: [],
  progress: null,
  error: null,
  done: false,
};

export function matchJobKey(city: City, profile: TasteProfile) {
  return [
    CLIENT_CACHE_EPOCH,
    city.id,
    city.latitude.toFixed(2),
    city.longitude.toFixed(2),
    profile.flavor,
    profile.brewMethod,
    profile.milk,
    profile.adventure,
  ].join(":");
}

function emit() {
  for (const listener of listeners) {
    listener(state);
  }
}

export function getMatchJobState() {
  return state;
}

export function subscribeMatchJob(listener: (state: MatchJobState) => void) {
  listeners.add(listener);
  listener(state);
  return () => {
    listeners.delete(listener);
  };
}

export function startMatchJob() {
  const city = loadCity();
  const profile = loadTasteProfile();
  if (!city || !profile) {
    state = {
      ...state,
      error: PUBLIC_ERRORS.lostAnswers,
      done: true,
    };
    emit();
    return;
  }

  const key = matchJobKey(city, profile);
  if (
    state.key === key &&
    controller &&
    !hasPlaceholderRecommendations(state.recommendations)
  ) {
    emit();
    return;
  }
  if (
    state.key === key &&
    state.done &&
    !state.error &&
    !hasPlaceholderRecommendations(state.recommendations) &&
    state.recommendations?.length
  ) {
    emit();
    return;
  }

  if (state.key && state.key !== key) {
    clearMatchResults();
  }

  controller?.abort();
  controller = new AbortController();
  const signal = controller.signal;
  state = {
    key,
    match: null,
    recommendations: null,
    localRoasters: [],
    progress: null,
    error: null,
    done: false,
  };
  emit();
  void runMatchJob({ city, profile, signal, key });
}

async function runMatchJob({
  city,
  profile,
  signal,
  key,
}: {
  city: City;
  profile: TasteProfile;
  signal: AbortSignal;
  key: string;
}) {
  try {
    const response = await fetch("/api/match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city, profile }),
      signal,
    });
    const contentType = response.headers.get("content-type") ?? "";

    if (!contentType.includes("ndjson")) {
      const data = (await response.json()) as { error?: string };
      throw new Error(data.error || PUBLIC_ERRORS.generic);
    }
    if (!response.body) {
      throw new Error(PUBLIC_ERRORS.generic);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finished = false;

    while (!finished) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.trim()) {
          continue;
        }
        let event: MatchStreamEvent;
        try {
          event = JSON.parse(line) as MatchStreamEvent;
        } catch {
          continue;
        }

        if (state.key !== key) {
          return;
        }

        if (event.type === "progress") {
          state = {
            ...state,
            progress: {
              percent: matchProgressPercent(event.index, event.total),
              label: event.label || MATCH_PROGRESS_STEPS[0].label,
            },
          };
          emit();
        } else if (event.type === "match") {
          if (!event.match?.summary || isPlaceholderTasteMatch(event.match)) {
            continue;
          }
          saveTasteMatch(event.match);
          state = { ...state, match: event.match };
          emit();
        } else if (event.type === "done") {
          const recommendations = omitChainShops(
            (event.recommendations ?? []).filter(
              (rec) => !isPlaceholderRecommendation(rec),
            ),
            (rec) => rec.roasterName,
          );
          const localRoasters = omitChainShops(
            (event.localRoasters ?? []).filter(
              (roaster) => !isPlaceholderLocalRoaster(roaster),
            ),
            (roaster) => roaster.roasterName,
          );
          if (
            !event.match ||
            isPlaceholderTasteMatch(event.match) ||
            !recommendations.length
          ) {
            throw new Error(PUBLIC_ERRORS.generic);
          }
          saveTasteMatch(event.match);
          saveRecommendations(recommendations);
          saveLocalRoasters(localRoasters);
          state = {
            ...state,
            match: event.match,
            recommendations,
            localRoasters,
            done: true,
            error: null,
          };
          finished = true;
          emit();
          break;
        } else if (event.type === "error") {
          throw new Error(event.error || PUBLIC_ERRORS.generic);
        }
      }

      if (done) {
        break;
      }
    }

    if (state.key === key && !state.done && !state.error) {
      throw new Error(PUBLIC_ERRORS.generic);
    }
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") {
      return;
    }
    if (state.key !== key) {
      return;
    }
    state = {
      ...state,
      error: toPublicError(cause),
      done: true,
    };
    emit();
  } finally {
    if (state.key === key) {
      controller = null;
    }
  }
}
