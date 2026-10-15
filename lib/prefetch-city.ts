"use client";

import { useEffect } from "react";
import { loadCity } from "@/lib/storage";
import type { City } from "@/lib/types";

let lastKey: string | null = null;

function cityKey(city: City) {
  return `${city.id}:${city.latitude.toFixed(2)}:${city.longitude.toFixed(2)}`;
}

export function prefetchCityInventory(city?: City | null) {
  const selected = city ?? loadCity();
  if (!selected) {
    return;
  }

  const key = cityKey(selected);
  if (lastKey === key) {
    return;
  }
  lastKey = key;

  void fetch("/api/prefetch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ city: selected }),
    keepalive: true,
  }).catch(() => {
    lastKey = null;
  });
}

export function usePrefetchCity() {
  useEffect(() => {
    prefetchCityInventory();
  }, []);
}
