import { createHash } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { MATCH_CACHE_VERSION } from "@/lib/cache-version";
import { swrCacheDir } from "@/lib/cache-path";

export type SwrStatus = "fresh" | "stale" | "miss" | "expired";

export interface SwrEntry<T> {
  value: T;
  storedAt: number;
}

interface SwrStore {
  memory: Map<string, SwrEntry<unknown>>;
  inflight: Map<string, Promise<unknown>>;
}

const globalForSwr = globalThis as typeof globalThis & {
  __coffeeFinderSwr?: SwrStore;
  __coffeeFinderSwrVersion?: string;
};

function store(): SwrStore {
  if (
    !globalForSwr.__coffeeFinderSwr ||
    globalForSwr.__coffeeFinderSwrVersion !== MATCH_CACHE_VERSION
  ) {
    globalForSwr.__coffeeFinderSwr = {
      memory: new Map(),
      inflight: new Map(),
    };
    globalForSwr.__coffeeFinderSwrVersion = MATCH_CACHE_VERSION;
  }
  return globalForSwr.__coffeeFinderSwr;
}

function cacheDir() {
  return swrCacheDir();
}

function cachePath(key: string) {
  const hash = createHash("sha1").update(key).digest("hex");
  return path.join(cacheDir(), `${hash}.json`);
}

async function readDisk<T>(key: string): Promise<SwrEntry<T> | null> {
  try {
    const raw = await readFile(cachePath(key), "utf8");
    const parsed = JSON.parse(raw) as Partial<SwrEntry<T>>;
    if (!parsed || typeof parsed.storedAt !== "number") {
      return null;
    }
    return { value: parsed.value as T, storedAt: parsed.storedAt };
  } catch {
    return null;
  }
}

async function writeDisk<T>(key: string, entry: SwrEntry<T>) {
  try {
    await mkdir(cacheDir(), { recursive: true });
    await writeFile(cachePath(key), JSON.stringify(entry), "utf8");
  } catch (cause) {
    console.error("[cache] could not write", key, cause);
  }
}

export async function peekSwr<T>(
  key: string,
  softMs: number,
  hardMs: number,
): Promise<
  | { status: "fresh" | "stale"; value: T; storedAt: number }
  | { status: "miss" | "expired"; value: null; storedAt: number | null }
> {
  const memory = store().memory.get(key) as SwrEntry<T> | undefined;
  const entry = memory ?? (await readDisk<T>(key));
  if (!entry) {
    return { status: "miss", value: null, storedAt: null };
  }
  if (!memory) {
    store().memory.set(key, entry);
  }

  const age = Date.now() - entry.storedAt;
  if (age <= softMs) {
    return { status: "fresh", value: entry.value, storedAt: entry.storedAt };
  }
  if (age <= hardMs) {
    return { status: "stale", value: entry.value, storedAt: entry.storedAt };
  }
  return { status: "expired", value: null, storedAt: entry.storedAt };
}

export async function writeSwr<T>(key: string, value: T) {
  const entry: SwrEntry<T> = { value, storedAt: Date.now() };
  store().memory.set(key, entry);
  await writeDisk(key, entry);
}

export async function evictSwr(key: string) {
  store().memory.delete(key);
  try {
    await unlink(cachePath(key));
  } catch {
    // already gone
  }
}

export async function loadOnce<T>(
  key: string,
  load: () => Promise<T>,
): Promise<T> {
  const inflight = store().inflight;
  const existing = inflight.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const pending = load().finally(() => {
    inflight.delete(key);
  });
  inflight.set(key, pending);
  return pending;
}

export function scheduleBackground(task: () => Promise<void>) {
  const run = async () => {
    try {
      await task();
    } catch (cause) {
      console.error("[cache] background refresh failed", cause);
    }
  };

  void import("next/server")
    .then(({ after }) => {
      try {
        after(run);
      } catch {
        void run();
      }
    })
    .catch(() => {
      void run();
    });
}

export async function readThroughSwr<T>({
  key,
  softMs,
  hardMs,
  load,
  refresh,
  isReusable = () => true,
  force = false,
}: {
  key: string;
  softMs: number;
  hardMs: number;
  load: () => Promise<T>;
  refresh?: () => Promise<T>;
  isReusable?: (value: T) => boolean;
  /** Reload even if cached, keeping the cached value when the reload is unusable. */
  force?: boolean;
}): Promise<{ value: T; status: SwrStatus }> {
  const hit = await peekSwr<T>(key, softMs, hardMs);
  if (
    force &&
    (hit.status === "fresh" || hit.status === "stale") &&
    isReusable(hit.value)
  ) {
    try {
      const next = await loadOnce(key, load);
      if (isReusable(next)) {
        await writeSwr(key, next);
        return { value: next, status: "fresh" };
      }
      console.log(`[cache] kept ${key} (reload came back empty)`);
    } catch (cause) {
      console.error(`[cache] kept ${key} (reload failed)`, cause);
    }
    return { value: hit.value, status: hit.status };
  }
  if (hit.status === "fresh" || hit.status === "stale") {
    if (isReusable(hit.value)) {
      if (hit.status === "stale") {
        scheduleBackground(async () => {
          const next = await loadOnce(key, refresh ?? load);
          if (isReusable(next)) {
            await writeSwr(key, next);
            console.log(`[cache] refreshed ${key}`);
          }
        });
      }
      return { value: hit.value, status: hit.status };
    }
    await evictSwr(key);
  }

  const value = await loadOnce(key, load);
  if (isReusable(value)) {
    await writeSwr(key, value);
  }
  return { value, status: hit.status };
}
