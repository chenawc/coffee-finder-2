"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import OptionCircles from "../option-circles";
import { trackEvent } from "@/lib/analytics";
import { DEFAULT_MILK, MILK_OPTIONS } from "@/lib/milk";
import { usePrefetchCity } from "@/lib/prefetch-city";
import { loadMilkPreference, saveMilkPreference } from "@/lib/storage";
import type { MilkPreferenceId } from "@/lib/types";

export default function MilkPicker() {
  const router = useRouter();
  const [selected, setSelected] = useState<MilkPreferenceId>(DEFAULT_MILK);
  const [error, setError] = useState<string | null>(null);

  usePrefetchCity();

  useEffect(() => {
    setSelected(loadMilkPreference() ?? DEFAULT_MILK);
  }, []);

  function handleNext() {
    if (!selected) {
      setError("pick one");
      return;
    }

    saveMilkPreference(selected);
    trackEvent("quiz_continue", { quiz_step: "milk", quiz_value: selected });
    router.push("/explore/adventure");
  }

  return (
    <>
      <OptionCircles
        legend="u like milk or nah?"
        options={MILK_OPTIONS}
        selected={selected}
        onSelect={(id) => {
          setSelected(id);
          setError(null);
          trackEvent("quiz_choice", { quiz_step: "milk", quiz_value: id });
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
