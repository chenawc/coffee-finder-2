export const GA_MEASUREMENT_ID =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";

export function isGaId(value: string) {
  return /^G-[A-Z0-9]+$/i.test(value);
}

export function readServerGaId() {
  const env = process.env;
  return (
    env["GA_MEASUREMENT_ID"]?.trim() ||
    env["NEXT_PUBLIC_GA_MEASUREMENT_ID"]?.trim() ||
    ""
  );
}
