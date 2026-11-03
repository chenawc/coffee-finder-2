import type { BrewMethodId, BrewMethodOption } from "@/lib/types";

export const DEFAULT_BREW_METHOD: BrewMethodId = "pourover";

export const BREW_METHOD_OPTIONS: BrewMethodOption[] = [
  {
    id: "pourover",
    label: "pour-over n drip",
    image: "/bunny-process-pourover.png",
    alt: "A bunny pouring a kettle into a dripper",
  },
  {
    id: "espresso",
    label: "espresso n aeropress",
    image: "/bunny-process-espresso.png",
    alt: "A bunny pressing down on an AeroPress",
  },
  {
    id: "iced",
    label: "iced or cold brew",
    image: "/bunny-process-iced.png",
    alt: "A bunny hugging a tall iced coffee",
  },
  {
    id: "unknown",
    label: "i dunno",
    image: "/bunny-process-idk.png",
    alt: "A bunny shrugging because it does not know how it brews coffee",
  },
];
