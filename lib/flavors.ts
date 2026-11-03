import type { FlavorId, FlavorOption } from "@/lib/types";

export const DEFAULT_FLAVOR: FlavorId = "balanced";

export const FLAVOR_OPTIONS: FlavorOption[] = [
  {
    id: "fruity",
    label: "bright n fruity",
    description: "berries, stone fruit, orange blossom, sweet jam",
    image: "/bunny-flavor-fruity.png",
    alt: "A bunny sipping coffee with a huge sparkly grin",
  },
  {
    id: "balanced",
    label: "smooth n balanced",
    description: "caramel, milk chocolate, red apple",
    image: "/bunny-flavor-balanced.png",
    alt: "A bunny sipping coffee with a sleepy peaceful smile",
  },
  {
    id: "bold",
    label: "rich n bold",
    description: "chocolate, toasted nuts, brown sugar, smoky",
    image: "/bunny-flavor-bold.png",
    alt: "A bunny sipping coffee with a dramatic intense face",
  },
  {
    id: "funky",
    label: "funky n wild",
    description: "citrus, cherry, floral honey, tea",
    image: "/bunny-flavor-funky.png",
    alt: "A bunny sipping coffee with a dizzy wild grin",
  },
];
