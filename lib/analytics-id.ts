export const GA_MEASUREMENT_ID =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";

export function isGaId(value: string) {
  return /^G-[A-Z0-9]+$/i.test(value);
}
