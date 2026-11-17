import path from "node:path";

export function cacheRoot() {
  const fromEnv = process.env.CACHE_DIR?.trim();
  if (fromEnv) {
    return fromEnv;
  }
  return path.join(process.cwd(), ".cache");
}

export function swrCacheDir() {
  return path.join(cacheRoot(), "swr");
}
