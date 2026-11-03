"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import OptionCircles from "../option-circles";
import { trackEvent } from "@/lib/analytics";
import { DEFAULT_FLAVOR, FLAVOR_OPTIONS } from "@/lib/flavors";
import { usePrefetchCity } from "@/lib/prefetch-city";
import { loadFlavor, saveFlavor } from "@/lib/storage";
import type { FlavorId } from "@/lib/types";

export default function FlavorPicker() {
  const router = useRouter();
  const [selected, setSelected] = useState<FlavorId>(DEFAULT_FLAVOR);
  const [error, setError] = useState<string | null>(null);

  usePrefetchCity();

  useEffect(() => {
    setSelected(loadFlavor() ?? DEFAULT_FLAVOR);
  }, []);

  function handleNext() {
    if (!selected) {
      setError("pick a flavor");
      return;
    }

    saveFlavor(selected);
    trackEvent("quiz_continue", { quiz_step: "flavor", quiz_value: selected });
    router.push("/explore/process");
  }

  return (
    <>
      <OptionCircles
        legend="what kind of flavors do you like?"
        options={FLAVOR_OPTIONS}
        selected={selected}
        onSelect={(id) => {
          setSelected(id);
          setError(null);
          trackEvent("quiz_choice", { quiz_step: "flavor", quiz_value: id });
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
