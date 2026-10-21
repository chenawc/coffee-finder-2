export function isGaId(value: string) {
  return /^G-[A-Z0-9]+$/i.test(value);
}

const FALLBACK_GA_MEASUREMENT_ID = "G-Y5RBBTHTFT";

function envGaId() {
  return (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "").trim();
}

export const GA_MEASUREMENT_ID = isGaId(envGaId())
  ? envGaId()
  : FALLBACK_GA_MEASUREMENT_ID;

export function readServerGaId() {
  const env = process.env;
  const fromRuntime = (
    env["GA_MEASUREMENT_ID"] ||
    env["NEXT_PUBLIC_GA_MEASUREMENT_ID"] ||
    ""
  ).trim();
  return isGaId(fromRuntime) ? fromRuntime : FALLBACK_GA_MEASUREMENT_ID;
}
