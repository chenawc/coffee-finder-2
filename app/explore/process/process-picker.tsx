"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import OptionCircles from "../option-circles";
import { trackEvent } from "@/lib/analytics";
import { BREW_METHOD_OPTIONS, DEFAULT_BREW_METHOD } from "@/lib/brew-methods";
import { usePrefetchCity } from "@/lib/prefetch-city";
import { loadBrewMethod, saveBrewMethod } from "@/lib/storage";
import type { BrewMethodId } from "@/lib/types";

export default function ProcessPicker() {
  const router = useRouter();
  const [selected, setSelected] = useState<BrewMethodId>(DEFAULT_BREW_METHOD);
  const [error, setError] = useState<string | null>(null);

  usePrefetchCity();

  useEffect(() => {
    setSelected(loadBrewMethod() ?? DEFAULT_BREW_METHOD);
  }, []);

  function handleNext() {
    if (!selected) {
      setError("pick how you make coffee");
      return;
    }

    saveBrewMethod(selected);
    trackEvent("quiz_continue", {
      quiz_step: "brew",
      quiz_value: selected,
    });
    router.push("/explore/milk");
  }

  return (
    <>
      <OptionCircles
        legend="how do you make ur coffee?"
        options={BREW_METHOD_OPTIONS}
        selected={selected}
        onSelect={(id) => {
          setSelected(id);
          setError(null);
          trackEvent("quiz_choice", { quiz_step: "brew", quiz_value: id });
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
