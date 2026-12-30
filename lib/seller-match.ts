const GENERIC_WORDS =
  /\b(the|coffees?|roasters?|roastery|roasting|company|co|inc|llc|store|online)\b/g;
const PLACE_SUFFIX =
  /\s(new york|nyc|ny|los angeles|la|san francisco|sf|bay area)$/;

function plainName(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    // "Cafecito Organico - Supporting Livelihoods" is still Cafecito Organico.
    .split(/\s[-–|]\s/)[0]
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function coreWords(plain: string) {
  return plain
    // "Olas Coffee Roasters and Cafe" is Olas, but "Cafe 1802" is not 1802.
    .replace(/\s(and )?(cafe|bakery)$/, "")
    .replace(GENERIC_WORDS, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function coreName(plain: string) {
  // Dropping a final "coffee" covers run-together names: "goodboybobcoffee".
  return coreWords(plain).join("").replace(/coffee$/, "");
}

function isSameSeller(roasterName: string, sellerName: string) {
  const roaster = plainName(roasterName);
  const seller = plainName(sellerName);
  const core = coreName(roaster);
  if (!core) {
    return false;
  }
  return (
    coreName(seller) === core ||
    // Shop adds its city: "Irving Farm New York".
    coreName(seller.replace(PLACE_SUFFIX, "")) === core ||
    // Map adds a description: "Counter Culture Coffee Bay Area Roastery …".
    (coreWords(seller).length >= 2 && roaster.startsWith(`${seller} `))
  );
}

/**
 * Keeps only bags whose shop is really this roaster. The catalog search
 * matches loosely ("Civil Coffee" also finds "Civil Goat Coffee"), which would
 * credit a roaster with someone else's coffee.
 */
export function bagsFromSameSeller<T extends { roasterName: string }>(
  roasterName: string,
  bags: T[],
): T[] {
  const name = plainName(roasterName);
  const exact = bags.filter((bag) => plainName(bag.roasterName) === name);
  return exact.length > 0 && coreName(name)
    ? exact
    : bags.filter((bag) => isSameSeller(roasterName, bag.roasterName));
}
