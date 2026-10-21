"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { trackEvent } from "@/lib/analytics";
import { startMatchJob, subscribeMatchJob } from "@/lib/match-job";
import { loadTasteMatch } from "@/lib/storage";
import type { TasteMatch } from "@/lib/types";

export default function TasteSummary() {
  const [match, setMatch] = useState<TasteMatch | null>(null);
  const [ready, setReady] = useState(false);
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    const saved = loadTasteMatch();
    if (saved) {
      setMatch(saved);
      setReady(true);
      trackEvent("taste_viewed");
      return;
    }

    setWaiting(true);
    setReady(true);
    startMatchJob();
    return subscribeMatchJob((state) => {
      if (state.match) {
        setMatch(state.match);
        setWaiting(false);
        trackEvent("taste_viewed");
        return;
      }
      if (state.error) {
        setWaiting(false);
      }
    });
  }, []);

  if (!ready) {
    return null;
  }

  if (waiting) {
    return (
      <main className="flex w-full max-w-xl flex-col items-center text-center">
        <p className="font-display text-2xl font-semibold tracking-wide text-foreground">
          still tasting...
        </p>
      </main>
    );
  }

  if (!match) {
    return (
      <main className="flex w-full max-w-xl flex-col items-center text-center">
        <p className="font-display text-2xl font-semibold tracking-wide text-foreground">
          we don't have ur match yet
        </p>
        <Link
          href="/explore/matching"
          className="mt-8 rounded-full bg-terracotta px-8 py-3 font-sans text-base font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
        >
          find it
        </Link>
      </main>
    );
  }

  return (
    <main className="flex w-full max-w-xl flex-col items-center text-center">
      <Image
        src="/bunny-excited.png"
        alt="A bunny cheering because they figured out what coffee you like"
        width={640}
        height={640}
        priority
        className="h-auto w-72 sm:w-96"
      />
      <h1 className="mt-6 font-display text-3xl font-semibold tracking-wide text-foreground sm:text-4xl">
        ooo we got u
      </h1>
      <p className="mt-5 whitespace-pre-line text-lg leading-8 text-foreground/80">
        {match.summary}
      </p>
        <Link
          href="/explore/picks"
          onClick={() => trackEvent("taste_continue")}
          className="mt-8 rounded-full bg-terracotta px-8 py-3 font-sans text-base font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
        >
          next
        </Link>
    </main>
  );
}
