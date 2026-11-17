import { env } from "node:process";

function liveProcessEnv(): NodeJS.ProcessEnv {
  try {
    const fromFunction = new Function("return process.env")() as
      | NodeJS.ProcessEnv
      | undefined;
    if (fromFunction) {
      return fromFunction;
    }
  } catch {
    // bundler blocked Function
  }
  return env;
}

export function serverEnv(name: string) {
  const value = liveProcessEnv()[name];
  return typeof value === "string" ? value : "";
}

export function envChecks() {
  const live = liveProcessEnv();
  return {
    CRON_SECRET: Boolean(live.CRON_SECRET),
    GEMINI_API_KEY: Boolean(live.GEMINI_API_KEY),
    CACHE_DIR: Boolean(live.CACHE_DIR),
    railwayService: live.RAILWAY_SERVICE_NAME || null,
    railwayEnvironment: live.RAILWAY_ENVIRONMENT_NAME || live.RAILWAY_ENVIRONMENT || null,
  };
}
