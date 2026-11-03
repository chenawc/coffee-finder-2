"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import OptionCircles from "../option-circles";
import { trackEvent } from "@/lib/analytics";
import { ADVENTURE_OPTIONS, DEFAULT_ADVENTURE } from "@/lib/adventure";
import { startMatchJob } from "@/lib/match-job";
import { usePrefetchCity } from "@/lib/prefetch-city";
import { loadAdventure, saveAdventure } from "@/lib/storage";
import type { AdventureId } from "@/lib/types";

export default function AdventurePicker() {
  const router = useRouter();
  const [selected, setSelected] = useState<AdventureId>(DEFAULT_ADVENTURE);
  const [error, setError] = useState<string | null>(null);

  usePrefetchCity();

  useEffect(() => {
    setSelected(loadAdventure() ?? DEFAULT_ADVENTURE);
  }, []);

  function handleNext() {
    if (!selected) {
      setError("pick one");
      return;
    }

    saveAdventure(selected);
    trackEvent("quiz_continue", {
      quiz_step: "adventure",
      quiz_value: selected,
    });
    trackEvent("match_started");
    startMatchJob();
    router.push("/explore/matching");
  }

  return (
    <>
      <OptionCircles
        legend="how adventurous are you feeling?"
        options={ADVENTURE_OPTIONS}
        selected={selected}
        onSelect={(id) => {
          setSelected(id);
          setError(null);
          trackEvent("quiz_choice", { quiz_step: "adventure", quiz_value: id });
        }}
      />
      {error ? (
        <p className="mt-6 text-sm text-terracotta" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        onClick={handleNext}
        className="mt-8 cursor-pointer rounded-full bg-terracotta px-8 py-3 font-sans text-base font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
      >
        next
      </button>
    </>
  );
}
