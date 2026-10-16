/**
 * Coffee brands with 20+ locations. Used as a blacklist so chain shops
 * never show up in bag recs or leftover nearby-roaster picks.
 */
const CHAIN_SHOP_ALIASES = [
  "7 leaves",
  "85c",
  "amt coffee",
  "aroma espresso bar",
  "bad ass coffee",
  "biggby",
  "black rifle",
  "black rock coffee",
  "blank street",
  "blue bottle",
  "bluestone lane",
  "caffe bene",
  "caffe nero",
  "cafe nero",
  "caffe ritazza",
  "caribou",
  "cbtl",
  "coffee 1",
  "coffee bean and tea leaf",
  "coffee bean tea leaf",
  "coffee beanery",
  "coffee club",
  "coffee fellows",
  "costa coffee",
  "dunkin",
  "dunkin donuts",
  "dunn brothers",
  "dutch bros",
  "dutch brothers",
  "espresso house",
  "foxtail",
  "gloria jeans",
  "gregorys coffee",
  "hudsons coffee",
  "human bean",
  "its a grind",
  "jamaica blue",
  "joe and the juice",
  "la colombe",
  "luckin",
  "pacific coffee",
  "peets",
  "philz",
  "pjs coffee",
  "port city java",
  "pret",
  "pret a manger",
  "scooters",
  "seattles best",
  "second cup",
  "seven leaves",
  "starbucks",
  "the coffee bean and tea leaf",
  "tim hortons",
  "tullys",
  "zarraffas",
] as const;

function foldShopName(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "")
    .replace(/&/g, " and ")
    .replace(/[°º]/g, " ")
    .replace(/85\s*(degrees)?\s*c\b/g, "85c")
    .replace(/coffee\s*#\s*1\b/g, "coffee 1")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const CHAIN_SHOP_ALIAS_SET = new Set(
  CHAIN_SHOP_ALIASES.map((alias) => foldShopName(alias)),
);

export function isChainShop(name: string) {
  const folded = foldShopName(name);
  if (!folded) {
    return false;
  }

  const options = folded.startsWith("the ")
    ? [folded, folded.slice(4)]
    : [folded, `the ${folded}`];

  for (const option of options) {
    if (CHAIN_SHOP_ALIAS_SET.has(option)) {
      return true;
    }
    for (const alias of CHAIN_SHOP_ALIAS_SET) {
      if (option.startsWith(`${alias} `)) {
        return true;
      }
    }
  }

  return false;
}

export function omitChainShops<T>(items: T[], nameOf: (item: T) => string) {
  return items.filter((item) => !isChainShop(nameOf(item)));
}
