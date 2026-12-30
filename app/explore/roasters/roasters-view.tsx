"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { trackEvent } from "@/lib/analytics";
import { cityPagePath } from "@/lib/city-pages";
import { DIRECTORY_PROGRESS_STEPS, matchProgressPercent } from "@/lib/match-progress";
import {
  ALL_AREAS_ID,
  metroAreaOptions,
  roasterInMetroArea,
} from "@/lib/metro-areas";
import { PUBLIC_ERRORS } from "@/lib/public-error";
import type { City } from "@/lib/types";
import {
  loadCity,
  loadDirectory,
  saveDirectory,
} from "@/lib/storage";
import type { LocalDirectoryRoaster } from "@/lib/types";
import RoasterSection from "./roaster-section";

const PAGE_SIZE = 10;

async function readDirectoryStream(
  city: NonNullable<ReturnType<typeof loadCity>>,
  signal: AbortSignal,
  onProgress: (progress: { percent: number; label: string }) => void,
) {
  const response = await fetch("/api/local-directory", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ city }),
    signal,
  });
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("ndjson")) {
    const data = (await response.json()) as {
      error?: string;
      roasters?: LocalDirectoryRoaster[];
    };
    if (data.error) {
      throw new Error(data.error);
    }
    if (!data.roasters?.length) {
      throw new Error(PUBLIC_ERRORS.noBags);
    }
    return data.roasters;
  }
  if (!response.body) {
    throw new Error(PUBLIC_ERRORS.generic);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let roasters: LocalDirectoryRoaster[] | null = null;
  let streamError: string | null = null;

  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.trim()) {
        continue;
      }
      let event: {
        type?: string;
        index?: number;
        total?: number;
        label?: string;
        error?: string;
        roasters?: LocalDirectoryRoaster[];
      };
      try {
        event = JSON.parse(line) as typeof event;
      } catch {
        continue;
      }
      if (event.type === "progress" && event.label) {
        onProgress({
          percent: matchProgressPercent(event.index ?? 0, event.total ?? 3),
          label: event.label,
        });
      } else if (event.type === "done") {
        roasters = event.roasters ?? [];
      } else if (event.type === "error") {
        streamError = event.error || PUBLIC_ERRORS.generic;
      }
    }

    if (done) {
      break;
    }
  }

  if (streamError) {
    throw new Error(streamError);
  }
  if (!roasters?.length) {
    throw new Error(PUBLIC_ERRORS.noBags);
  }
  return roasters;
}

export default function RoastersView() {
  const router = useRouter();
  const [roasters, setRoasters] = useState<LocalDirectoryRoaster[] | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [ready, setReady] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [city, setCity] = useState<City | null>(null);
  const [area, setArea] = useState(ALL_AREAS_ID);
  const [cityLabel, setCityLabel] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ percent: number; label: string }>({
    percent: 8,
    label: DIRECTORY_PROGRESS_STEPS[0].label,
  });

  useEffect(() => {
    const city = loadCity();
    if (!city) {
      router.replace("/");
      return;
    }
    const cityPage = cityPagePath(city);
    if (cityPage) {
      router.replace(cityPage);
      return;
    }
    setCity(city);
    setCityLabel(city.name);

    const saved = loadDirectory();
    if (saved?.length) {
      setRoasters(saved);
      setReady(true);
      trackEvent("local_directory_viewed", {
        roaster_count: saved.length,
        bag_count: saved.reduce((sum, shop) => sum + shop.bags.length, 0),
      });
      return;
    }

    setWaiting(true);
    setReady(true);
    trackEvent("local_directory_waiting");
    const controller = new AbortController();
    void readDirectoryStream(city, controller.signal, setProgress)
      .then((next) => {
        saveDirectory(next);
        setRoasters(next);
        setWaiting(false);
        trackEvent("local_directory_viewed", {
          roaster_count: next.length,
          bag_count: next.reduce((sum, shop) => sum + shop.bags.length, 0),
        });
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") {
          return;
        }
        const message =
          cause instanceof Error ? cause.message : PUBLIC_ERRORS.generic;
        setError(message);
        setWaiting(false);
        trackEvent("local_directory_error", { error_message: message });
      });

    return () => controller.abort();
  }, [router]);

  if (!ready) {
    return null;
  }

  if (waiting) {
    return (
      <main className="flex w-full max-w-xl flex-col items-center justify-center self-center px-6 text-center">
        <Image
          src="/bunny-matching.png"
          alt="A bunny asking a busy coffee roaster about beans"
          width={640}
          height={640}
          priority
          className="h-auto w-72 sm:w-96"
        />
        <h1 className="mt-6 font-display text-2xl font-semibold leading-snug tracking-wide text-foreground sm:text-3xl">
          still digging up bags
          {cityLabel ? ` near ${cityLabel.toLowerCase()}` : ""}
        </h1>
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
      </main>
    );
  }

  if (error || !roasters) {
    return (
      <main className="flex w-full max-w-xl flex-col items-center self-center px-6 text-center">
        <p className="font-display text-2xl font-semibold tracking-wide text-foreground">
          {error || "we lost ur shops. wanna start over?"}
        </p>
        <Link
          href="/"
          className="mt-8 rounded-full bg-terracotta px-8 py-3 font-sans text-base font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
        >
          start over
        </Link>
      </main>
    );
  }

  const filtered =
    !city || area === ALL_AREAS_ID
      ? roasters
      : roasters.filter((roaster) => roasterInMetroArea(roaster, city, area));
  const areaOptions = city ? metroAreaOptions(roasters, city) : [];
  const visible = filtered.slice(0, visibleCount);

  return (
    <main className="flex w-full flex-col items-center pb-20">
      <div className="flex w-full max-w-xl flex-col items-center">
        <Link href="/" aria-label="Back to home">
          <Image
            src="/bunny-excited.png"
            alt=""
            width={160}
            height={160}
            className="h-auto w-36"
          />
        </Link>
        <h1 className="mt-4 px-6 text-center font-display text-3xl font-semibold tracking-wide text-foreground sm:text-4xl">
          your local roasters
        </h1>
        {areaOptions.length > 1 ? (
          <label className="mt-8 w-full max-w-md px-6 text-left">
            <span className="mb-2 block font-sans text-xs font-semibold uppercase tracking-[0.18em] text-foreground/45">
              neighborhood
            </span>
            <span className="relative block">
              <select
                value={area}
                onChange={(event) => {
                  const next = event.target.value;
                  setArea(next);
                  setVisibleCount(PAGE_SIZE);
                  trackEvent("directory_filter", { area: next });
                }}
                className="w-full cursor-pointer appearance-none rounded-2xl border border-foreground/15 bg-white/70 px-5 py-3.5 pr-12 text-base text-foreground shadow-sm outline-none focus:border-terracotta focus:ring-2 focus:ring-terracotta/30"
              >
                {areaOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-foreground/40"
              >
                ▾
              </span>
            </span>
          </label>
        ) : null}
        <div className="mt-12 flex w-full flex-col gap-14">
          {visible.length > 0 ? (
            visible.map((roaster) => (
              <RoasterSection
                key={roaster.id}
                roaster={roaster}
                cityLabel={city?.label ?? null}
              />
            ))
          ) : (
            <p className="px-6 text-center text-base text-foreground/55">
              no shops in that area yet
            </p>
          )}
        </div>
        {visibleCount < filtered.length ? (
          <button
            type="button"
            onClick={() => {
              setVisibleCount((count) => count + PAGE_SIZE);
              trackEvent("show_more_roasters", {
                shown_count: Math.min(visibleCount + PAGE_SIZE, filtered.length),
                roaster_count: filtered.length,
              });
            }}
            className="mt-12 cursor-pointer rounded-full border border-[#2c1810]/15 bg-transparent px-5 py-2 font-sans text-sm font-medium text-foreground/55 transition-colors hover:border-terracotta/40 hover:text-terracotta"
          >
            show more roasters
          </button>
        ) : null}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#2c1810]/6 bg-[#faf4ea]/80 px-6 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-[2px]">
        <div className="mx-auto flex max-w-xl justify-center">
          <Link
            href="/explore/flavors"
            onClick={() => trackEvent("directory_to_flavor")}
            className="cursor-pointer rounded-full border border-[#2c1810]/10 bg-[#f3e6d4] px-6 py-2 font-sans text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-[#ead9c4]"
          >
            explore my flavor palette
          </Link>
        </div>
      </div>
    </main>
  );
}
