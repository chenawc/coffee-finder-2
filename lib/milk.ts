import type { MilkPreferenceId, MilkPreferenceOption } from "@/lib/types";

export const DEFAULT_MILK: MilkPreferenceId = "unsure";

export const MILK_OPTIONS: MilkPreferenceOption[] = [
  {
    id: "yes",
    label: "yes plz",
    image: "/bunny-milk-yes.png",
    alt: "A bunny steaming a pitcher of milk",
  },
  {
    id: "no",
    label: "nope",
    image: "/bunny-milk-no.png",
    alt: "A bunny sipping black coffee",
  },
  {
    id: "unsure",
    label: "not sure",
    image: "/bunny-milk-unsure.png",
    alt: "A bunny holding a milky coffee and a black coffee at the same time",
  },
];
