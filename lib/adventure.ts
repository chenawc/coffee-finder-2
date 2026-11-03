import type { AdventureId, AdventureOption } from "@/lib/types";

export const DEFAULT_ADVENTURE: AdventureId = "curious";

export const ADVENTURE_OPTIONS: AdventureOption[] = [
  {
    id: "scared",
    label: "i'm scared",
    image: "/bunny-adventure-scared.png",
    alt: "A bunny hiding behind its paws looking scared",
  },
  {
    id: "curious",
    label: "i'm curious",
    image: "/bunny-adventure-curious.png",
    alt: "A bunny tilting its head with a curious smile",
  },
  {
    id: "yolo",
    label: "YOLO",
    image: "/bunny-adventure-yolo.png",
    alt: "A bunny jumping with a wild excited grin",
  },
];
