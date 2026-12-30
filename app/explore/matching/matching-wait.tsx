"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { trackEvent } from "@/lib/analytics";
import { directoryPath } from "@/lib/city-pages";
import { isAllowedCity } from "@/lib/allowed-cities";
import { startMatchJob, subscribeMatchJob } from "@/lib/match-job";
import { MATCH_PROGRESS_STEPS } from "@/lib/match-progress";
import { PUBLIC_ERRORS } from "@/lib/public-error";
import { loadCity, loadTasteProfile } from "@/lib/storage";

export default function MatchingWait() {
  const router = useRouter();
  const navigated = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ percent: number; label: string }>({
    percent: 8,
    label: MATCH_PROGRESS_STEPS[0].label,
  });

  useEffect(() => {
    const city = loadCity();
    const profile = loadTasteProfile();
    if (!city || !profile) {
      setError(PUBLIC_ERRORS.lostAnswers);
      trackEvent("match_error", { error_message: PUBLIC_ERRORS.lostAnswers });
      return;
    }
    if (!isAllowedCity(city)) {
      setError(PUBLIC_ERRORS.cityUnavailable);
      trackEvent("match_error", { error_message: PUBLIC_ERRORS.cityUnavailable });
      return;
    }

    startMatchJob();
    return subscribeMatchJob((state) => {
      if (state.error) {
        setError(state.error);
        trackEvent("match_error", { error_message: state.error });
        return;
      }
      if (state.progress) {
        setProgress(state.progress);
      }
      const hasBags = (state.recommendations?.length ?? 0) > 0;
      if (
        state.match &&
        (state.done || hasBags) &&
        !navigated.current
      ) {
        navigated.current = true;
        router.push("/explore/picks");
      }
    });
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
          <p className="max-w-sm text-base leading-relaxed text-terracotta" role="alert">
            {error}
          </p>
          {loadCity() ? (
            <Link
              href={directoryPath(loadCity())}
              onClick={() => trackEvent("match_error_to_directory")}
              className="rounded-full bg-terracotta px-8 py-3 font-sans text-base font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
            >
              see all local roasters
            </Link>
          ) : null}
          <Link
            href="/"
            className="rounded-full border border-[#2c1810]/10 bg-[#f3e6d4] px-8 py-3 font-sans text-base font-semibold text-foreground shadow-sm transition-colors hover:bg-[#ead9c4]"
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
