import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { cacheRoot } from "@/lib/cache-path";
import { serverEnv } from "@/lib/server-env";

export const MATCHES_PER_IP_PER_DAY = 10;

// Comma-separated IPs that skip the daily limit (Railway variable UNLIMITED_IPS).
function unlimitedIps() {
  return new Set(
    serverEnv("UNLIMITED_IPS")
      .split(",")
      .map((ip) => normalizeIp(ip))
      .filter(Boolean),
  );
}

function normalizeIp(ip: string) {
  const trimmed = ip.trim().toLowerCase();
  return trimmed.startsWith("::ffff:") ? trimmed.slice("::ffff:".length) : trimmed;
}

function isLocalIp(ip: string) {
  const value = normalizeIp(ip);
  return (
    value === "::1" ||
    value === "localhost" ||
    value === "127.0.0.1" ||
    value.startsWith("127.")
  );
}

export function isUnlimitedIp(ip: string) {
  const value = normalizeIp(ip);
  return isLocalIp(value) || unlimitedIps().has(value);
}

interface LimitStore {
  day: string;
  counts: Map<string, number>;
}

const globalForLimits = globalThis as typeof globalThis & {
  __coffeeFinderMatchLimits?: LimitStore;
};

function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

function limitsPath() {
  return path.join(cacheRoot(), "match-limits.json");
}

function store(): LimitStore {
  const day = todayUtc();
  const existing = globalForLimits.__coffeeFinderMatchLimits;
  if (!existing || existing.day !== day) {
    const next = {
      day,
      counts: new Map<string, number>(),
    };
    globalForLimits.__coffeeFinderMatchLimits = next;
    return next;
  }
  return existing;
}

async function hydrateFromDisk() {
  const memory = store();
  if (memory.counts.size > 0) {
    return memory;
  }

  try {
    const raw = await readFile(limitsPath(), "utf8");
    const parsed = JSON.parse(raw) as { day?: string; counts?: Record<string, number> };
    if (parsed.day !== memory.day || !parsed.counts) {
      return memory;
    }
    memory.counts = new Map(Object.entries(parsed.counts));
  } catch {
    // no saved limits yet
  }

  return memory;
}

async function persist(memory: LimitStore) {
  try {
    await mkdir(path.dirname(limitsPath()), { recursive: true });
    await writeFile(
      limitsPath(),
      JSON.stringify({
        day: memory.day,
        counts: Object.fromEntries(memory.counts),
      }),
      "utf8",
    );
  } catch (cause) {
    console.error("[match-limit] could not write", cause);
  }
}

export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return normalizeIp(first);
    }
  }

  return normalizeIp(
    request.headers.get("x-real-ip")?.trim() ||
      request.headers.get("cf-connecting-ip")?.trim() ||
      "unknown",
  );
}

export async function consumeMatchSlot(ip: string) {
  if (isUnlimitedIp(ip)) {
    return "ok" as const;
  }

  const memory = await hydrateFromDisk();
  const used = memory.counts.get(normalizeIp(ip)) ?? 0;
  if (used >= MATCHES_PER_IP_PER_DAY) {
    return "limited" as const;
  }

  memory.counts.set(normalizeIp(ip), used + 1);
  await persist(memory);
  return "ok" as const;
}
