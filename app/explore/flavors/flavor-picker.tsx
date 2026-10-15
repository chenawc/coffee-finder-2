"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import OptionCircles from "../option-circles";
import { FLAVOR_OPTIONS } from "@/lib/flavors";
import { usePrefetchCity } from "@/lib/prefetch-city";
import { loadFlavor, saveFlavor } from "@/lib/storage";
import type { FlavorId } from "@/lib/types";

export default function FlavorPicker() {
  const router = useRouter();
  const [selected, setSelected] = useState<FlavorId | null>(null);
  const [error, setError] = useState<string | null>(null);

  usePrefetchCity();

  useEffect(() => {
    setSelected(loadFlavor());
  }, []);

  function handleNext() {
    if (!selected) {
      setError("pick a flavor");
      return;
    }

    saveFlavor(selected);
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
