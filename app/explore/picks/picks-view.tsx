"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  trackAdsOutboundClick,
  trackEvent,
  trackRoasterClick,
} from "@/lib/analytics";
import { directoryPath } from "@/lib/city-pages";
import { limitBagsPerRoaster } from "@/lib/bag-limits";
import {
  getMatchJobState,
  matchJobKey,
  startMatchJob,
  subscribeMatchJob,
} from "@/lib/match-job";
import { MATCH_PROGRESS_STEPS } from "@/lib/match-progress";
import { isPlaceholderRecommendation } from "@/lib/placeholder-cache";
import { tasteProfileTags } from "@/lib/profile-labels";
import {
  loadCity,
  loadLocalRoasters,
  loadRecommendations,
  loadTasteMatch,
  loadTasteProfile,
  saveLocalRoasters,
  saveRecommendations,
} from "@/lib/storage";
import type { CoffeeRecommendation, LocalRoasterRecommendation } from "@/lib/types";

function buyLabel(source: CoffeeRecommendation["source"]) {
  if (source === "in_store") {
    return "find this roaster";
  }
  if (source === "website") {
    return "see the bag";
  }
  return "buy this bag";
}

function mapsUrl(rec: CoffeeRecommendation) {
  const city = loadCity();
  const query = [rec.roasterName, rec.roasterLocation || city?.label]
    .filter(Boolean)
    .join(" ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function handleOutboundButtonClick(track: () => void) {
  track();
  trackAdsOutboundClick();
}

function homepageUrl(rec: CoffeeRecommendation) {
  if (rec.websiteUrl) {
    return rec.websiteUrl;
  }
  try {
    return new URL(rec.buyUrl).origin;
  } catch {
    return null;
  }
}

function RecommendationCard({ rec }: { rec: CoffeeRecommendation }) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = rec.imageUrl && !imageFailed;
  const homepage = homepageUrl(rec);
  const roasterName = (
    <span className="font-sans text-sm font-semibold uppercase tracking-[0.18em] text-terracotta">
      {rec.roasterName}
    </span>
  );

  return (
    <article className="w-full">
      <div className="overflow-hidden rounded-[2rem] border border-[#2c1810]/10 bg-white/70 shadow-sm">
        <div className="flex aspect-square items-center justify-center bg-cream">
          {showImage ? (
            // Product photos come from many roaster CDNs.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={rec.imageUrl ?? ""}
              alt={`${rec.productName} bag from ${rec.roasterName}`}
              className="h-full w-full object-contain p-6"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <Image
              src="/bunny-excited.png"
              alt=""
              width={240}
              height={240}
              className="h-auto w-36 opacity-80"
            />
          )}
        </div>
      </div>
      <div className="mt-5 text-left">
        {homepage ? (
          <a
            href={homepage}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackRoasterClick({
                linkType: "site",
                list: "bags",
                roasterName: rec.roasterName,
                productName: rec.productName,
                url: homepage,
              })
            }
            className="inline-block underline decoration-terracotta/40 underline-offset-4 transition-colors hover:text-terracotta hover:decoration-terracotta"
          >
            {roasterName}
          </a>
        ) : (
          <p>{roasterName}</p>
        )}
        {rec.roasterLocation ? (
          <p className="mt-1 text-sm text-foreground/55">{rec.roasterLocation}</p>
        ) : null}
        <h2 className="mt-2 font-display text-2xl font-semibold tracking-wide text-foreground">
          {rec.productName}
        </h2>
        <p className="mt-3 text-base leading-7 text-foreground/80">
          {rec.description}
        </p>
        <p className="mt-2 text-base leading-7 text-foreground/70">
          {rec.rationale}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <a
            href={rec.buyUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              handleOutboundButtonClick(() =>
                trackRoasterClick({
                  linkType: "buy",
                  list: "bags",
                  roasterName: rec.roasterName,
                  productName: rec.productName,
                  url: rec.buyUrl,
                }),
              )
            }
            className="inline-flex rounded-full bg-terracotta px-6 py-2.5 font-sans text-sm font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
          >
            {buyLabel(rec.source)}
          </a>
          {rec.source !== "in_store" ? (
            <a
              href={mapsUrl(rec)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                handleOutboundButtonClick(() =>
                  trackRoasterClick({
                    linkType: "maps",
                    list: "bags",
                    roasterName: rec.roasterName,
                    productName: rec.productName,
                    url: mapsUrl(rec),
                  }),
                )
              }
              className="inline-flex rounded-full border border-[#2c1810]/10 bg-[#f3e6d4] px-6 py-2.5 font-sans text-sm font-semibold text-foreground transition-colors hover:bg-[#ead9c4]"
            >
              find this roaster
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function localMapsUrl(roaster: LocalRoasterRecommendation) {
  const city = loadCity();
  const query = [roaster.roasterName, roaster.location || city?.label]
    .filter(Boolean)
    .join(" ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function fillRoasterPreviews(
  roasters: LocalRoasterRecommendation[],
  setLocals: (next: LocalRoasterRecommendation[]) => void,
  signal: AbortSignal,
) {
  if (
    roasters.length === 0 ||
    roasters.every((roaster) => roaster.websiteUrl && roaster.imageUrl)
  ) {
    return;
  }
  const city = loadCity();
  if (!city) {
    return;
  }

  void fetch("/api/roaster-previews", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ roasters, city }),
    signal,
  })
    .then(async (response) => {
      if (!response.ok) {
        return;
      }
      const data = (await response.json()) as {
        roasters?: LocalRoasterRecommendation[];
      };
      const next = data.roasters;
      if (!Array.isArray(next) || next.length === 0) {
        return;
      }
      saveLocalRoasters(next);
      setLocals(next);
    })
    .catch((cause: unknown) => {
      if (cause instanceof DOMException && cause.name === "AbortError") {
        return;
      }
    });
}

function LocalRoasterCard({ roaster }: { roaster: LocalRoasterRecommendation }) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = roaster.imageUrl && !imageFailed;

  useEffect(() => {
    setImageFailed(false);
  }, [roaster.imageUrl]);
  const mapsHref = localMapsUrl(roaster);
  const roasterName = (
    <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-terracotta">
      {roaster.roasterName}
    </span>
  );

  return (
    <article className="w-44 shrink-0 snap-start sm:w-48">
      <a
        href={mapsHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() =>
          trackRoasterClick({
            linkType: "maps",
            list: "leftover",
            roasterName: roaster.roasterName,
            url: mapsHref,
          })
        }
        className="block overflow-hidden rounded-2xl border border-[#2c1810]/10 bg-white/70 shadow-sm"
      >
        <div className="flex aspect-square items-center justify-center bg-cream">
          {showImage ? (
            // Roaster photos come from shop site preview images.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={roaster.imageUrl ?? ""}
              alt={`${roaster.roasterName} roaster`}
              className="h-full w-full object-cover"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <Image
              src="/bunny-excited.png"
              alt=""
              width={160}
              height={160}
              className="h-auto w-20 opacity-80"
            />
          )}
        </div>
      </a>
      <div className="mt-3 text-left">
        {roaster.websiteUrl ? (
          <a
            href={roaster.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackRoasterClick({
                linkType: "site",
                list: "leftover",
                roasterName: roaster.roasterName,
                url: roaster.websiteUrl ?? "",
              })
            }
            className="inline-block underline decoration-terracotta/40 underline-offset-4 transition-colors hover:text-terracotta hover:decoration-terracotta"
          >
            {roasterName}
          </a>
        ) : (
          <p>{roasterName}</p>
        )}
        {roaster.location ? (
          <p className="mt-1 text-xs text-foreground/55">{roaster.location}</p>
        ) : null}
        <p className="mt-2 text-sm leading-5 text-foreground/80">
          {roaster.description}
        </p>
        <p className="mt-1.5 text-sm leading-5 text-foreground/65">
          {roaster.rationale}
        </p>
        <a
          href={mapsHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            handleOutboundButtonClick(() =>
              trackRoasterClick({
                linkType: "maps",
                list: "leftover",
                roasterName: roaster.roasterName,
                url: mapsHref,
              }),
            )
          }
          className="mt-3 inline-flex rounded-full bg-terracotta px-3.5 py-1.5 font-sans text-xs font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
        >
          find this roaster
        </a>
      </div>
    </article>
  );
}

export default function PicksView() {
  const [recs, setRecs] = useState<CoffeeRecommendation[] | null>(null);
  const [locals, setLocals] = useState<LocalRoasterRecommendation[]>([]);
  const [summary, setSummary] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [cityLabel, setCityLabel] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ percent: number; label: string }>(
    () =>
      getMatchJobState().progress ?? {
        percent: 8,
        label: MATCH_PROGRESS_STEPS[0].label,
      },
  );

  useEffect(() => {
    const profile = loadTasteProfile();
    const city = loadCity();
    const savedMatch = loadTasteMatch();
    setTags(profile ? tasteProfileTags(profile) : []);
    setCityLabel(city?.name ?? null);
    let reportedTaste = false;
    const showTaste = (text: string) => {
      setSummary(text);
      if (!reportedTaste) {
        reportedTaste = true;
        trackEvent("taste_viewed");
      }
    };
    if (savedMatch?.summary) {
      showTaste(savedMatch.summary);
    }

    const currentKey =
      city && profile ? matchJobKey(city, profile) : null;
    const saved = loadRecommendations();
    const limited = saved ? limitBagsPerRoaster(saved) : saved;
    const job = getMatchJobState();
    const jobIsCurrent = Boolean(currentKey && job.key === currentKey);
    const jobPending = Boolean(jobIsCurrent && !job.done && !job.error);
    const live = jobIsCurrent
      ? (job.recommendations ?? []).filter(
          (rec) => !isPlaceholderRecommendation(rec),
        )
      : [];

    const previewController = new AbortController();
    let reportedView = false;
    const showBags = (
      bags: CoffeeRecommendation[],
      locals: LocalRoasterRecommendation[],
    ) => {
      const next = limitBagsPerRoaster(bags);
      setRecs(next);
      setLocals(locals);
      fillRoasterPreviews(locals, setLocals, previewController.signal);
      setWaiting(false);
      setError(null);
      if (!reportedView) {
        reportedView = true;
        trackEvent("picks_viewed", {
          bag_count: next.length,
          leftover_count: locals.length,
        });
      }
    };

    const listenForBags = () =>
      subscribeMatchJob((state) => {
        if (currentKey && state.key && state.key !== currentKey) {
          return;
        }
        if (state.progress) {
          setProgress(state.progress);
        }
        if (state.match?.summary) {
          showTaste(state.match.summary);
        }
        const incoming = (state.recommendations ?? []).filter(
          (rec) => !isPlaceholderRecommendation(rec),
        );
        if (incoming.length) {
          showBags(incoming, state.localRoasters);
          return;
        }
        if (state.error) {
          setError(state.error);
          setWaiting(false);
          trackEvent("picks_error", { error_message: state.error });
        }
      });

    if (jobIsCurrent && job.error && !live.length) {
      setError(job.error);
      setWaiting(false);
      setReady(true);
      trackEvent("picks_error", { error_message: job.error });
      return;
    }

    const readyBags = live.length ? live : limited && !jobPending ? limited : null;

    if (readyBags && !jobPending) {
      const savedLocals = loadLocalRoasters() ?? [];
      showBags(readyBags, savedLocals);
      setReady(true);
      if (saved && limited && limited.length !== saved.length) {
        saveRecommendations(limited);
      }
      if (readyBags.every((rec) => rec.roasterLocation)) {
        return () => previewController.abort();
      }

      const controller = new AbortController();
      void fetch("/api/roaster-locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          names: readyBags.map((rec) => rec.roasterName),
          city,
        }),
        signal: controller.signal,
      })
        .then(async (response) => {
          if (!response.ok) {
            return;
          }
          const data = (await response.json()) as {
            locations?: Record<string, string | null>;
          };
          const locations = data.locations ?? {};
          const updated = readyBags.map((rec) => ({
            ...rec,
            roasterLocation:
              rec.roasterLocation || locations[rec.roasterName] || null,
          }));
          saveRecommendations(updated);
          setRecs(updated);
        })
        .catch((cause: unknown) => {
          if (cause instanceof DOMException && cause.name === "AbortError") {
            return;
          }
        });

      return () => {
        controller.abort();
        previewController.abort();
      };
    }

    setWaiting(true);
    setReady(true);
    trackEvent("picks_waiting");
    startMatchJob();
    const unsubscribe = listenForBags();
    return () => {
      previewController.abort();
      unsubscribe();
    };
  }, []);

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

  if (!recs) {
    return (
      <main className="flex w-full max-w-xl flex-col items-center self-center px-6 text-center">
        <p className="font-display text-2xl font-semibold tracking-wide text-foreground">
          {error || "we lost ur bags. wanna start over?"}
        </p>
        <Link
          href={directoryPath(loadCity())}
          onClick={() => trackEvent("picks_to_directory")}
          className="mt-8 rounded-full bg-terracotta px-8 py-3 font-sans text-base font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
        >
          see all local roasters
        </Link>
        <Link
          href="/"
          className="mt-4 rounded-full border border-[#2c1810]/10 bg-[#f3e6d4] px-8 py-3 font-sans text-base font-semibold text-foreground shadow-sm transition-colors hover:bg-[#ead9c4]"
        >
          start over
        </Link>
      </main>
    );
  }

  return (
    <main className="flex w-full flex-col items-center">
      <div className="flex w-full max-w-md flex-col items-center px-6">
        <Link href="/" aria-label="Back to home">
          <Image
            src="/bunny-excited.png"
            alt=""
            width={160}
            height={160}
            className="h-auto w-36"
          />
        </Link>
        <h1 className="mt-4 text-center font-display text-3xl font-semibold tracking-wide text-foreground sm:text-4xl">
          ooo we got u
        </h1>
        {tags.length > 0 ? (
          <ul className="mt-4 flex flex-wrap justify-center gap-2">
            {tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full border border-[#2c1810]/10 bg-[#f3e6d4] px-3 py-1 font-sans text-xs font-medium tracking-wide text-foreground/60"
              >
                {tag}
              </li>
            ))}
          </ul>
        ) : null}
        {summary ? (
          <p className="mt-6 whitespace-pre-line text-center text-base leading-7 text-foreground/80">
            {summary}
          </p>
        ) : null}
        <div className="my-12 h-px w-full bg-[#2c1810]/10" aria-hidden />
        <h2 className="w-full text-center font-display text-2xl font-semibold tracking-wide text-foreground sm:text-3xl">
          bags we dug up for u
        </h2>
        <div className="mt-10 flex w-full flex-col gap-14">
          {recs.slice(0, expanded ? 10 : 3).map((rec) => (
            <RecommendationCard key={rec.id} rec={rec} />
          ))}
        </div>
        {!expanded && recs.length > 3 ? (
          <button
            type="button"
            onClick={() => {
              setExpanded(true);
              trackEvent("show_more_bags", { bag_count: recs.length });
            }}
            className="mt-12 cursor-pointer rounded-full border border-[#2c1810]/15 bg-transparent px-5 py-2 font-sans text-sm font-medium text-foreground/55 transition-colors hover:border-terracotta/40 hover:text-terracotta"
          >
            show more bags
          </button>
        ) : null}
      </div>
      {locals.length > 0 ? (
        <section className="w-full max-w-md">
          <div className="mx-6 my-12 h-px bg-[#2c1810]/10" aria-hidden />
          <h2 className="px-6 text-center font-display text-2xl font-semibold tracking-wide text-foreground sm:text-3xl">
            more nearby roasters
          </h2>
          <p className="mt-2 px-6 text-center text-sm text-foreground/55">
            local shops that still fit ur vibe
          </p>
          <div className="mt-6 flex gap-4 overflow-x-auto px-6 pb-3 [scrollbar-width:thin] snap-x snap-mandatory">
            {locals.map((roaster) => (
              <LocalRoasterCard key={roaster.id} roaster={roaster} />
            ))}
          </div>
        </section>
      ) : null}
      <Link
        href={directoryPath(loadCity())}
        onClick={() => trackEvent("picks_to_directory")}
        className="mt-16 cursor-pointer rounded-full border border-[#2c1810]/10 bg-[#f3e6d4] px-8 py-3 font-sans text-base font-semibold text-foreground shadow-sm transition-colors hover:bg-[#ead9c4]"
      >
        see all local roasters
      </Link>
    </main>
  );
}
