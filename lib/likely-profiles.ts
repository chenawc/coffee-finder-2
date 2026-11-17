import type {
  AdventureId,
  BrewMethodId,
  FlavorId,
  MilkPreferenceId,
  TasteProfile,
} from "@/lib/types";

const FLAVORS: FlavorId[] = ["fruity", "balanced", "bold", "funky"];
const BREW_METHODS: BrewMethodId[] = [
  "pourover",
  "espresso",
  "iced",
  "unknown",
];
const MILKS: MilkPreferenceId[] = ["yes", "no", "unsure"];
const ADVENTURES: AdventureId[] = ["scared", "curious", "yolo"];

/**
 * Relative likelihood of quiz answers from broad US at-home / specialty
 * coffee trends (NCA drinking-occasion mix, SCA retail flavor norms):
 * chocolate-nut-caramel bags still dominate, drip remains the largest
 * home method, espresso and iced are large and growing, milk drinks are
 * common in cafes while black is common among specialty drinkers, and
 * most people want familiar-to-curious rather than experimental.
 */
export const FLAVOR_WEIGHTS: Record<FlavorId, number> = {
  balanced: 0.4,
  bold: 0.28,
  fruity: 0.22,
  funky: 0.1,
};

export const BREW_WEIGHTS: Record<BrewMethodId, number> = {
  pourover: 0.36,
  espresso: 0.28,
  iced: 0.26,
  unknown: 0.1,
};

export const MILK_WEIGHTS: Record<MilkPreferenceId, number> = {
  yes: 0.4,
  no: 0.38,
  unsure: 0.22,
};

export const ADVENTURE_WEIGHTS: Record<AdventureId, number> = {
  curious: 0.5,
  scared: 0.3,
  yolo: 0.2,
};

export function profileLikelihood(profile: TasteProfile) {
  return (
    FLAVOR_WEIGHTS[profile.flavor] *
    BREW_WEIGHTS[profile.brewMethod] *
    MILK_WEIGHTS[profile.milk] *
    ADVENTURE_WEIGHTS[profile.adventure]
  );
}

function allTasteProfiles(): TasteProfile[] {
  const profiles: TasteProfile[] = [];
  for (const flavor of FLAVORS) {
    for (const brewMethod of BREW_METHODS) {
      for (const milk of MILKS) {
        for (const adventure of ADVENTURES) {
          profiles.push({ flavor, brewMethod, milk, adventure });
        }
      }
    }
  }
  return profiles;
}

function profileKey(profile: TasteProfile) {
  return `${profile.flavor}/${profile.brewMethod}/${profile.milk}/${profile.adventure}`;
}

export const TOTAL_TASTE_PROFILES = FLAVORS.length *
  BREW_METHODS.length *
  MILKS.length *
  ADVENTURES.length;

export const LIKELY_PROFILE_COVERAGE = 0.5;

export function likelyTasteProfiles(
  coverage = LIKELY_PROFILE_COVERAGE,
): TasteProfile[] {
  const ranked = allTasteProfiles().sort((left, right) => {
    const delta = profileLikelihood(right) - profileLikelihood(left);
    if (delta !== 0) {
      return delta;
    }
    return profileKey(left).localeCompare(profileKey(right));
  });
  const count = Math.max(1, Math.ceil(ranked.length * coverage));
  return ranked.slice(0, count);
}
