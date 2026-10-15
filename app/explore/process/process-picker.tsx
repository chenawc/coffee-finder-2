"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import OptionCircles from "../option-circles";
import { BREW_METHOD_OPTIONS } from "@/lib/brew-methods";
import { usePrefetchCity } from "@/lib/prefetch-city";
import { loadBrewMethod, saveBrewMethod } from "@/lib/storage";
import type { BrewMethodId } from "@/lib/types";

export default function ProcessPicker() {
  const router = useRouter();
  const [selected, setSelected] = useState<BrewMethodId | null>(null);
  const [error, setError] = useState<string | null>(null);

  usePrefetchCity();

  useEffect(() => {
    setSelected(loadBrewMethod());
  }, []);

  function handleNext() {
    if (!selected) {
      setError("pick how you make coffee");
      return;
    }

    saveBrewMethod(selected);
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
