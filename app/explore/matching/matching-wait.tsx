"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  MATCH_PROGRESS_STEPS,
  matchProgressPercent,
} from "@/lib/match-progress";
import {
  loadCity,
  loadTasteProfile,
  saveLocalRoasters,
  saveRecommendations,
  saveTasteMatch,
} from "@/lib/storage";
import type { MatchAndRecommendResponse } from "@/lib/types";

interface ProgressEvent {
  type: "progress";
  index: number;
  total: number;
  label: string;
}

interface DoneEvent extends MatchAndRecommendResponse {
  type: "done";
}

interface ErrorEvent {
  type: "error";
  error?: string;
}

type MatchStreamEvent = ProgressEvent | DoneEvent | ErrorEvent;

export default function MatchingWait() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ percent: number; label: string }>({
    percent: 8,
    label: MATCH_PROGRESS_STEPS[0].label,
  });

  useEffect(() => {
    const controller = new AbortController();

    async function matchTaste() {
      const city = loadCity();
      const profile = loadTasteProfile();
      if (!city || !profile) {
        setError("we lost ur answers. wanna start over?");
        return;
      }

      try {
        const response = await fetch("/api/match", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ city, profile }),
          signal: controller.signal,
        });
        const contentType = response.headers.get("content-type") ?? "";

        if (!contentType.includes("ndjson")) {
          const data = (await response.json()) as { error?: string };
          throw new Error(data.error || "could not match this taste");
        }

        if (!response.body) {
          throw new Error("could not match this taste");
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
            if (event.type === "progress") {
              setProgress({
                percent: matchProgressPercent(event.index, event.total),
                label: event.label,
              });
            } else if (event.type === "done") {
              if (!event.match || !event.recommendations?.length) {
                throw new Error("could not match this taste");
              }
              setProgress({ percent: 100, label: "found some good bags" });
              saveTasteMatch(event.match);
              saveRecommendations(event.recommendations);
              saveLocalRoasters(event.localRoasters ?? []);
              finished = true;
              router.push("/explore/taste");
              break;
            } else if (event.type === "error") {
              throw new Error(event.error || "could not match this taste");
            }
          }

          if (done) {
            break;
          }
        }

        if (!finished) {
          throw new Error("could not match this taste");
        }
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") {
          return;
        }
        setError(
          cause instanceof TypeError
            ? `[browser] /api/match ${cause.message}`
            : cause instanceof Error
              ? cause.message
              : "the bunny got lost. try again?",
        );
      }
    }

    void matchTaste();

    return () => controller.abort();
  }, [router]);

  return (
    <main className="flex w-full max-w-xl flex-col items-center text-center">
      <Image
        src="/bunny-matching.png"
        alt="A bunny asking a busy coffee roaster about beans"
        width={640}
        height={640}
        priority
        className="h-auto w-72 sm:w-96"
      />
      <h1 className="mt-6 font-display text-2xl font-semibold leading-snug tracking-wide text-foreground sm:text-3xl">
        please wait while we find the best coffee to match your taste budz
      </h1>
      {error ? (
        <div className="mt-8 flex flex-col items-center gap-4">
          <p
            className="w-full whitespace-pre-wrap text-left font-mono text-xs leading-relaxed text-terracotta"
            role="alert"
          >
            {error}
          </p>
          <Link
            href="/explore"
            className="rounded-full bg-terracotta px-8 py-3 font-sans text-base font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
          >
            start over
          </Link>
        </div>
      ) : (
        <div className="fixed bottom-8 left-1/2 z-10 w-[min(100%-3rem,18rem)] -translate-x-1/2">
          <div
            className="h-1.5 overflow-hidden rounded-full bg-[#ead9c4]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
            aria-label={progress.label}
          >
            <div
              className="progress-fill h-full rounded-full bg-terracotta transition-[width] duration-500 ease-out"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
          <p className="mt-2 text-center text-sm text-foreground/55">
            {progress.label}
          </p>
        </div>
      )}
    </main>
  );
}
