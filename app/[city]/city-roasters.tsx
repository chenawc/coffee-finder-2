"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import RoasterSection from "./roaster-section";
import { trackEvent } from "@/lib/analytics";
import type { CityPageArea } from "@/lib/city-page-roasters";
import { ALL_AREAS_ID } from "@/lib/metro-areas";
import { prefetchCityInventory } from "@/lib/prefetch-city";
import { loadCity, saveCity } from "@/lib/storage";
import type { City } from "@/lib/types";

export default function CityRoasters({
  areas,
  city,
}: {
  areas: CityPageArea[];
  city: City;
}) {
  const [areaId, setAreaId] = useState(ALL_AREAS_ID);
  const reportedView = useRef(false);

  useEffect(() => {
    if (reportedView.current) {
      return;
    }
    reportedView.current = true;
    const roasters = areas.flatMap((area) => area.roasters);
    // Report this page's city: visitors from search have no saved city.
    trackEvent("local_directory_viewed", {
      city: city.name,
      roaster_count: roasters.length,
      bag_count: roasters.reduce((sum, shop) => sum + shop.bags.length, 0),
    });
  }, [areas, city.name]);

  function startSurvey() {
    trackEvent("directory_to_flavor", { city: city.name });
    // Visitors from search have not picked a city yet, so this page picks it.
    if (loadCity()?.id !== city.id) {
      saveCity(city);
      prefetchCityInventory(city);
      trackEvent("begin_explore");
      trackEvent("city_selected", {
        city: city.name,
        city_label: city.label,
        path: "city_page",
      });
    }
  }

  const visible =
    areaId === ALL_AREAS_ID
      ? areas
      : areas.filter((area) => area.id === areaId);

  return (
    <>
      {areas.length > 1 ? (
        <label className="mt-8 w-full max-w-md px-6 text-left">
          <span className="mb-2 block font-sans text-xs font-semibold uppercase tracking-[0.18em] text-foreground/45">
            neighborhood
          </span>
          <span className="relative block">
            <select
              value={areaId}
              onChange={(event) => {
                setAreaId(event.target.value);
                trackEvent("directory_filter", {
                  city: city.name,
                  area: event.target.value,
                });
              }}
              className="w-full cursor-pointer appearance-none rounded-2xl border border-foreground/15 bg-white/70 px-5 py-3.5 pr-12 text-base text-foreground shadow-sm outline-none focus:border-terracotta focus:ring-2 focus:ring-terracotta/30"
            >
              <option value={ALL_AREAS_ID}>all areas</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.label}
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
        </label>
      ) : null}
      {visible.map((area) => (
        <section key={area.id} className="mt-14 w-full">
          <h2 className="px-6 text-left font-display text-2xl font-semibold tracking-wide text-foreground">
            {area.label}
          </h2>
          <div className="mt-8 flex w-full flex-col gap-14">
            {area.roasters.map((roaster) => (
              <RoasterSection
                key={roaster.id}
                roaster={roaster}
                city={city}
              />
            ))}
          </div>
        </section>
      ))}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#2c1810]/6 bg-[#faf4ea]/80 px-6 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-[2px]">
        <div className="mx-auto flex max-w-xl justify-center">
          <Link
            href="/explore/flavors"
            onClick={startSurvey}
            className="cursor-pointer rounded-full bg-terracotta px-6 py-2 font-sans text-sm font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
          >
            not sure? take the survey
          </Link>
        </div>
      </div>
    </>
  );
}
