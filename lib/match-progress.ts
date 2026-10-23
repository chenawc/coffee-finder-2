export const DIRECTORY_PROGRESS_STEPS = [
  { id: "map", label: "looking for roasters nearby" },
  { id: "bags", label: "checking bags from those shops" },
  { id: "shops", label: "asking around for more shops" },
] as const;

export const MATCH_PROGRESS_STEPS = [
  { id: "map", label: "looking for roasters nearby" },
  { id: "shops", label: "asking around for more shops" },
  { id: "bags", label: "checking bags from those shops" },
  { id: "taste", label: "matching them to ur taste" },
  { id: "details", label: "adding a few extra details" },
] as const;

export type MatchProgressId = (typeof MATCH_PROGRESS_STEPS)[number]["id"];

export function matchProgressPercent(index: number, total: number) {
  if (total <= 0) {
    return 8;
  }
  return Math.min(96, Math.round(((index + 0.35) / total) * 100));
}
