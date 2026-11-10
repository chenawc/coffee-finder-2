"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { trackEvent } from "@/lib/analytics";
import { AVAILABLE_CITIES } from "@/lib/available-cities";
import { isAllowedCity } from "@/lib/allowed-cities";
import { prefetchCityInventory } from "@/lib/prefetch-city";
import { saveCity } from "@/lib/storage";
import type { City } from "@/lib/types";

export default function CityForm() {
  const router = useRouter();
  const [selected, setSelected] = useState<City | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) {
      setError("pick a city");
      return;
    }
    if (!isAllowedCity(selected)) {
      setError("pick a city");
      return;
    }

    saveCity(selected);
    prefetchCityInventory(selected);
    trackEvent("begin_explore");
    trackEvent("city_selected", {
      city: selected.name,
      city_label: selected.label,
      path: "flavor_palette",
    });
    router.push("/explore/flavors");
  }

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <label htmlFor="city" className="sr-only">
        what city r u in?
      </label>
      <span className="relative block">
        <select
          id="city"
          value={selected?.id ?? ""}
          onChange={(event) => {
            const next = AVAILABLE_CITIES.find(
              (option) => option.city.id === event.target.value,
            );
            setSelected(next?.city ?? null);
            setError(null);
          }}
          className={`w-full cursor-pointer appearance-none rounded-2xl border border-foreground/15 bg-white/70 px-5 py-3.5 pr-12 text-base shadow-sm outline-none focus:border-terracotta focus:ring-2 focus:ring-terracotta/30 ${
            selected ? "text-foreground" : "text-foreground/45"
          }`}
        >
          <option value="" disabled hidden>
            what city r u in?
          </option>
          {AVAILABLE_CITIES.map((option) => (
            <option key={option.city.id} value={option.city.id}>
              {option.pickerLabel}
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

      {error ? (
        <p className="mt-3 text-sm text-terracotta" role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        className="mt-8 cursor-pointer rounded-full bg-terracotta px-8 py-3 font-sans text-base font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
      >
        start survey
      </button>
    </form>
  );
}
