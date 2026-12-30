const GENERIC_WORDS =
  /\b(the|coffees?|roasters?|roastery|roasting|company|co|store|online)\b/g;

function compact(value: string) {
  return value.replace(/[^a-z0-9]+/g, "");
}

function plainName(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/['’]/g, "");
}

function coreName(value: string) {
  // "Cafecito Organico - Supporting Livelihoods" is still Cafecito Organico.
  const beforeTagline = plainName(value).split(/\s[-–|]\s/)[0];
  // Second pass covers names run together, like "goodboybobcoffee".
  return compact(beforeTagline.replace(GENERIC_WORDS, " ")).replace(
    /coffee$/,
    "",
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
  const exactName = compact(plainName(roasterName));
  const exact = bags.filter(
    (bag) => compact(plainName(bag.roasterName)) === exactName,
  );
  if (exact.length > 0) {
    return exact;
  }
  const core = coreName(roasterName);
  return core
    ? bags.filter((bag) => coreName(bag.roasterName) === core)
    : [];
}
