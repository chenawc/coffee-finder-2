"use client";

import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { trackEvent } from "@/lib/analytics";
import { isAllowedCity } from "@/lib/allowed-cities";
import { prefetchCityInventory } from "@/lib/prefetch-city";
import { PUBLIC_ERRORS } from "@/lib/public-error";
import { loadCity, saveCity } from "@/lib/storage";
import type { City, CitySearchResponse } from "@/lib/types";

export default function CityForm() {
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<City[]>([]);
  const [selected, setSelected] = useState<City | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = loadCity();
    if (!saved) {
      return;
    }

    setSelected(saved);
    setQuery(saved.label);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2 || selected?.label === query) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(
          `/api/cities?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          throw new Error("Could not load cities");
        }
        const data = (await response.json()) as CitySearchResponse;
        setSuggestions(data.cities);
        setActiveIndex(0);
        setOpen(true);
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") {
          return;
        }
        setSuggestions([]);
        setError("couldn't find cities right now. try again?");
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [query, selected]);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  function chooseCity(city: City) {
    setSelected(city);
    setQuery(city.label);
    setSuggestions([]);
    setOpen(false);
    const allowed = isAllowedCity(city);
    setError(allowed ? null : PUBLIC_ERRORS.cityUnavailable);
    if (!allowed) {
      trackEvent("city_blocked", { city: city.name, city_label: city.label });
    }
  }

  function continueWith(path: "/explore/flavors" | "/explore/roasters") {
    if (!selected) {
      setError("pick a city from the list");
      setOpen(suggestions.length > 0);
      return;
    }

    if (!isAllowedCity(selected)) {
      setError(PUBLIC_ERRORS.cityUnavailable);
      return;
    }

    saveCity(selected);
    prefetchCityInventory(selected);
    trackEvent("city_selected", {
      city: selected.name,
      city_label: selected.label,
      path: path === "/explore/flavors" ? "flavor_palette" : "all_roasters",
    });
    router.push(path);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    continueWith("/explore/flavors");
  }

  const showList = open && (loading || suggestions.length > 0);

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-md">
      <div ref={wrapRef} className="relative">
        <label htmlFor="city" className="sr-only">
          City
        </label>
        <input
          id="city"
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={
            showList && suggestions[activeIndex]
              ? `${listId}-${suggestions[activeIndex].id}`
              : undefined
          }
          value={query}
          placeholder="start typing…"
          onChange={(event) => {
            const value = event.target.value;
            setQuery(value);
            setSelected((current) =>
              current && current.label !== value ? null : current,
            );
            setError(null);
            setOpen(true);
          }}
          onFocus={() => {
            if (suggestions.length > 0 || loading) {
              setOpen(true);
            }
          }}
          onKeyDown={(event) => {
            if (!showList) {
              return;
            }
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActiveIndex((index) =>
                suggestions.length === 0
                  ? 0
                  : (index + 1) % suggestions.length,
              );
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex((index) =>
                suggestions.length === 0
                  ? 0
                  : (index - 1 + suggestions.length) % suggestions.length,
              );
            } else if (event.key === "Enter" && suggestions[activeIndex]) {
              event.preventDefault();
              chooseCity(suggestions[activeIndex]);
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
          className="w-full rounded-2xl border border-foreground/15 bg-white/70 px-5 py-3.5 text-base text-foreground shadow-sm outline-none placeholder:text-foreground/35 focus:border-terracotta focus:ring-2 focus:ring-terracotta/30"
        />

        {showList ? (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-10 mt-2 w-full overflow-hidden rounded-2xl border border-foreground/10 bg-white py-1 shadow-lg"
          >
            {loading && suggestions.length === 0 ? (
              <li className="px-5 py-3 text-sm text-foreground/50">
                looking…
              </li>
            ) : (
              suggestions.map((city, index) => (
                <li
                  id={`${listId}-${city.id}`}
                  key={city.id}
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    chooseCity(city);
                  }}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={`cursor-pointer px-5 py-2.5 text-left text-sm ${
                    index === activeIndex
                      ? "bg-terracotta/15 text-foreground"
                      : "text-foreground/80"
                  }`}
                >
                  {city.label}
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>

      {error ? (
        <p className="mt-3 text-sm text-terracotta" role="alert">
          {error}
        </p>
      ) : (
        <p className="mt-3 text-sm text-foreground/45">
          currently limited to los angeles, san francisco, and new york city
          (manhattan, brooklyn, queens)
        </p>
      )}

      <div className="mt-8 flex flex-col items-center gap-3">
        <button
          type="submit"
          className="cursor-pointer rounded-full bg-terracotta px-8 py-3 font-sans text-base font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
        >
          explore my flavor palette
        </button>
        <button
          type="button"
          onClick={() => continueWith("/explore/roasters")}
          className="cursor-pointer rounded-full border border-[#2c1810]/10 bg-[#f3e6d4] px-8 py-3 font-sans text-base font-semibold text-foreground shadow-sm transition-colors hover:bg-[#ead9c4]"
        >
          see all local roasters
        </button>
      </div>
    </form>
  );
}
