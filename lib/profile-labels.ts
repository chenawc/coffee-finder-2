import type { TasteProfile } from "@/lib/types";
import { ADVENTURE_OPTIONS } from "@/lib/adventure";
import { BREW_METHOD_OPTIONS } from "@/lib/brew-methods";
import { FLAVOR_OPTIONS } from "@/lib/flavors";
import { MILK_OPTIONS } from "@/lib/milk";

function labelFor<Id extends string>(
  options: { id: Id; label: string }[],
  id: Id,
) {
  return options.find((option) => option.id === id)?.label ?? id;
}

export function describeTasteProfile(profile: TasteProfile) {
  return {
    flavor: labelFor(FLAVOR_OPTIONS, profile.flavor),
    brewMethod: labelFor(BREW_METHOD_OPTIONS, profile.brewMethod),
    milk: labelFor(MILK_OPTIONS, profile.milk),
    adventure: labelFor(ADVENTURE_OPTIONS, profile.adventure),
  };
}

const FLAVOR_TAGS: Record<TasteProfile["flavor"], string> = {
  fruity: "bright n fruity",
  balanced: "smooth n balanced",
  bold: "rich n bold",
  funky: "funky n wild",
};

const BREW_TAGS: Record<TasteProfile["brewMethod"], string> = {
  pourover: "pour-over drip",
  espresso: "espresso press",
  iced: "iced brew",
  unknown: "i dunno",
};

const MILK_TAGS: Record<TasteProfile["milk"], string> = {
  yes: "with milk",
  no: "no milk",
  unsure: "milk maybe",
};

const ADVENTURE_TAGS: Record<TasteProfile["adventure"], string> = {
  scared: "i'm scared",
  curious: "i'm curious",
  yolo: "going YOLO",
};

export function tasteProfileTags(profile: TasteProfile) {
  return [
    FLAVOR_TAGS[profile.flavor],
    BREW_TAGS[profile.brewMethod],
    MILK_TAGS[profile.milk],
    ADVENTURE_TAGS[profile.adventure],
  ];
}