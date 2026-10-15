"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { limitBagsPerRoaster } from "@/lib/bag-limits";
import { startMatchJob, subscribeMatchJob } from "@/lib/match-job";
import { tasteProfileTags } from "@/lib/profile-labels";
import {
  loadCity,
  loadLocalRoasters,
  loadRecommendations,
  loadTasteProfile,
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

function RecommendationCard({ rec }: { rec: CoffeeRecommendation }) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = rec.imageUrl && !imageFailed;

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
        <p className="font-sans text-sm font-semibold uppercase tracking-[0.18em] text-terracotta">
          {rec.roasterName}
        </p>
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
        <a
          href={rec.buyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex rounded-full bg-terracotta px-6 py-2.5 font-sans text-sm font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
        >
          {buyLabel(rec.source)}
        </a>
      </div>
    </article>
  );
}

function localLink(roaster: LocalRoasterRecommendation) {
  if (roaster.websiteUrl) {
    return { href: roaster.websiteUrl, label: "visit site" };
  }

  const city = loadCity();
  const query = [roaster.roasterName, roaster.location || city?.label]
    .filter(Boolean)
    .join(" ");
  return {
    href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
    label: "find this roaster",
  };
}

function LocalRoasterCard({ roaster }: { roaster: LocalRoasterRecommendation }) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = roaster.imageUrl && !imageFailed;
  const link = localLink(roaster);

  return (
    <article className="w-44 shrink-0 snap-start sm:w-48">
      <a
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        className="block overflow-hidden rounded-2xl border border-[#2c1810]/10 bg-white/70 shadow-sm"
      >
        <div className="flex aspect-square items-center justify-center bg-cream">
          {showImage ? (
            // Roaster photos come from shop sites and map sources.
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
        <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-terracotta">
          {roaster.roasterName}
        </p>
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
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex rounded-full bg-terracotta px-3.5 py-1.5 font-sans text-xs font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
        >
          {link.label}
        </a>
      </div>
    </article>
  );
}

export default function PicksView() {
  const [recs, setRecs] = useState<CoffeeRecommendation[] | null>(null);
  const [locals, setLocals] = useState<LocalRoasterRecommendation[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const profile = loadTasteProfile();
    setTags(profile ? tasteProfileTags(profile) : []);

    const saved = loadRecommendations();
    const limited = saved ? limitBagsPerRoaster(saved) : saved;
    if (limited) {
      setRecs(limited);
      setLocals(loadLocalRoasters() ?? []);
      setReady(true);
      if (saved && limited.length !== saved.length) {
        saveRecommendations(limited);
      }
      if (limited.every((rec) => rec.roasterLocation)) {
        return;
      }

      const controller = new AbortController();
      void fetch("/api/roaster-locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          names: limited.map((rec) => rec.roasterName),
          city: loadCity(),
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
          const updated = limited.map((rec) => ({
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

      return () => controller.abort();
    }

    setWaiting(true);
    setReady(true);
    startMatchJob();
    return subscribeMatchJob((state) => {
      if (state.recommendations?.length) {
        const next = limitBagsPerRoaster(state.recommendations);
        setRecs(next);
        setLocals(state.localRoasters);
        setWaiting(false);
        setError(null);
        return;
      }
      if (state.error) {
        setError(state.error);
        setWaiting(false);
      }
    });
  }, []);

  if (!ready) {
    return null;
  }

  if (waiting) {
    return (
      <main className="flex w-full max-w-xl flex-col items-center self-center px-6 text-center">
        <Image
          src="/bunny-matching.png"
          alt=""
          width={240}
          height={240}
          className="h-auto w-36"
        />
        <p className="mt-6 font-display text-2xl font-semibold tracking-wide text-foreground">
          still digging up bags
        </p>
        <p className="mt-3 text-base text-foreground/60">
          hang tight, we already got ur vibe
        </p>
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
          href="/explore"
          className="mt-8 rounded-full bg-terracotta px-8 py-3 font-sans text-base font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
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
            className="h-auto w-20"
          />
        </Link>
        <h1 className="mt-4 text-center font-display text-3xl font-semibold tracking-wide text-foreground sm:text-4xl">
          bags we dug up for u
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
        <div className="mt-10 flex w-full flex-col gap-14">
          {recs.slice(0, expanded ? 10 : 3).map((rec) => (
            <RecommendationCard key={rec.id} rec={rec} />
          ))}
        </div>
        {!expanded && recs.length > 3 ? (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="mt-12 cursor-pointer rounded-full border border-[#2c1810]/15 bg-transparent px-5 py-2 font-sans text-sm font-medium text-foreground/55 transition-colors hover:border-terracotta/40 hover:text-terracotta"
          >
            show more bags
          </button>
        ) : null}
      </div>
      {locals.length > 0 ? (
        <section className="mt-16 w-full max-w-md">
          <h2 className="px-6 text-center font-display text-xl font-semibold tracking-wide text-foreground">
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
    </main>
  );
}
