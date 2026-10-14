export const MAX_BAGS_PER_ROASTER = 1;

function roasterKey(name: string) {
  return name.trim().toLowerCase();
}

export function bagsForRoaster(
  bags: { roasterName: string }[],
  roasterName: string,
) {
  const key = roasterKey(roasterName);
  return bags.filter((bag) => roasterKey(bag.roasterName) === key).length;
}

export function canAddBagForRoaster(
  bags: { roasterName: string }[],
  roasterName: string,
  max = MAX_BAGS_PER_ROASTER,
) {
  return bagsForRoaster(bags, roasterName) < max;
}

export function limitBagsPerRoaster<T extends { roasterName: string }>(
  bags: T[],
  max = MAX_BAGS_PER_ROASTER,
): T[] {
  const limited: T[] = [];
  for (const bag of bags) {
    if (canAddBagForRoaster(limited, bag.roasterName, max)) {
      limited.push(bag);
    }
  }
  return limited;
}
