import type { City, LocalDirectoryRoaster } from "@/lib/types";

export const ALL_AREAS_ID = "all";
export const OTHER_AREA_ID = "other";

export interface MetroArea {
  id: string;
  label: string;
  aliases: string[];
  bounds?: {
    minLat: number;
    maxLat: number;
    minLon: number;
    maxLon: number;
  };
}

function fold(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function hasAlias(haystack: string, alias: string) {
  if (!alias) {
    return false;
  }
  return (
    haystack === alias ||
    haystack.startsWith(`${alias} `) ||
    haystack.endsWith(` ${alias}`) ||
    haystack.includes(` ${alias} `)
  );
}

function cityKey(city: City) {
  return fold(city.name);
}

const LA_AREAS: MetroArea[] = [
  {
    id: "la-downtown",
    label: "downtown & central",
    aliases: [
      "downtown",
      "downtown la",
      "dtla",
      "bunker hill",
      "little tokyo",
      "jewelry district",
      "fashion district",
      "arts district",
      "south park",
      "civic center",
      "chinatown",
      "koreatown",
      "mid wilshire",
      "larchmont",
      "hollywood",
      "east hollywood",
      "westlake",
      "macarthur park",
      "historic core",
      "financial district",
      "miracle mile",
      "hancock park",
      "fairfax",
      "melrose",
    ],
    bounds: { minLat: 34.03, maxLat: 34.09, minLon: -118.32, maxLon: -118.23 },
  },
  {
    id: "la-eastside",
    label: "eastside",
    aliases: [
      "echo park",
      "silver lake",
      "los feliz",
      "highland park",
      "eagle rock",
      "cypress park",
      "atwater",
      "atwater village",
      "glassell park",
      "mount washington",
      "lincoln heights",
      "boyle heights",
      "el sereno",
      "frogtown",
    ],
    bounds: { minLat: 34.06, maxLat: 34.16, minLon: -118.28, maxLon: -118.18 },
  },
  {
    id: "la-valley",
    label: "the valley",
    aliases: [
      "studio city",
      "sherman oaks",
      "north hollywood",
      "noho",
      "burbank",
      "van nuys",
      "encino",
      "northridge",
      "woodland hills",
      "toluca lake",
      "valley village",
      "panorama city",
      "reseda",
      "tujunga",
      "sun valley",
      "north hills",
      "tarzana",
      "granada hills",
    ],
    bounds: { minLat: 34.14, maxLat: 34.24, minLon: -118.55, maxLon: -118.3 },
  },
  {
    id: "la-westside",
    label: "westside",
    aliases: [
      "santa monica",
      "venice",
      "mar vista",
      "culver city",
      "west los angeles",
      "west la",
      "sawtelle",
      "palms",
      "brentwood",
      "westwood",
      "del rey",
      "marina del rey",
      "playa del rey",
      "playa vista",
      "cheviot hills",
      "beverly hills",
      "west hollywood",
      "mid city",
      "pico robertson",
    ],
    bounds: { minLat: 33.96, maxLat: 34.08, minLon: -118.5, maxLon: -118.36 },
  },
  {
    id: "la-south-bay",
    label: "south bay",
    aliases: [
      "manhattan beach",
      "redondo beach",
      "hermosa beach",
      "el segundo",
      "torrance",
      "hawthorne",
      "inglewood",
      "lawndale",
      "gardena",
    ],
    bounds: { minLat: 33.8, maxLat: 33.96, minLon: -118.45, maxLon: -118.3 },
  },
  {
    id: "la-sgv",
    label: "san gabriel valley",
    aliases: [
      "south pasadena",
      "pasadena",
      "olga",
      "glendale",
      "alhambra",
      "san marino",
      "arcadia",
      "monterey park",
      "san gabriel",
      "rosemead",
      "temple city",
    ],
    bounds: { minLat: 34.1, maxLat: 34.2, minLon: -118.2, maxLon: -117.98 },
  },
  {
    id: "la-harbor",
    label: "long beach, harbor & oc",
    aliases: [
      "long beach",
      "north long beach",
      "san pedro",
      "wilmington",
      "signal hill",
      "carson",
      "harbor city",
      "la mirada",
      "fullerton",
      "cerritos",
      "artesia",
      "huntington park",
      "compton",
      "norwalk",
      "downey",
      "whittier",
      "anaheim",
      "orange",
      "brea",
    ],
    bounds: { minLat: 33.74, maxLat: 33.98, minLon: -118.25, maxLon: -117.85 },
  },
];

const SF_AREAS: MetroArea[] = [
  {
    id: "sf-mission",
    label: "mission & central",
    aliases: [
      "mission",
      "mission district",
      "bernal heights",
      "castro",
      "noe valley",
      "dolores",
      "valencia",
      "potrero hill",
      "dogpatch",
    ],
    bounds: { minLat: 37.74, maxLat: 37.77, minLon: -122.43, maxLon: -122.4 },
  },
  {
    id: "sf-downtown",
    label: "downtown & soma",
    aliases: [
      "soma",
      "south of market",
      "downtown",
      "financial district",
      "fidi",
      "tenderloin",
      "union square",
      "embarcadero",
      "south beach",
      "rincon hill",
      "yerba buena",
    ],
    bounds: { minLat: 37.77, maxLat: 37.8, minLon: -122.42, maxLon: -122.39 },
  },
  {
    id: "sf-north",
    label: "northside",
    aliases: [
      "north beach",
      "russian hill",
      "nob hill",
      "marina",
      "cow hollow",
      "pacific heights",
      "chinatown",
      "hayes valley",
      "nopa",
      "haight",
      "alamo square",
    ],
    bounds: { minLat: 37.79, maxLat: 37.81, minLon: -122.44, maxLon: -122.41 },
  },
  {
    id: "sf-west",
    label: "westside",
    aliases: [
      "richmond",
      "inner richmond",
      "outer richmond",
      "sunset",
      "inner sunset",
      "outer sunset",
      "cole valley",
      "west portal",
    ],
    bounds: { minLat: 37.75, maxLat: 37.79, minLon: -122.51, maxLon: -122.45 },
  },
  {
    id: "sf-east-bay",
    label: "east bay",
    aliases: [
      "oakland",
      "berkeley",
      "alameda",
      "emeryville",
      "piedmont",
      "albany",
      "rockridge",
      "temescal",
    ],
    bounds: { minLat: 37.76, maxLat: 37.9, minLon: -122.32, maxLon: -122.2 },
  },
  {
    id: "sf-peninsula",
    label: "peninsula & north bay",
    aliases: [
      "south san francisco",
      "daly city",
      "san mateo",
      "burlingame",
      "redwood city",
      "palo alto",
      "menlo park",
      "millbrae",
      "sausalito",
      "mill valley",
      "san rafael",
      "marin",
    ],
    bounds: { minLat: 37.45, maxLat: 37.72, minLon: -122.48, maxLon: -122.12 },
  },
];

function areasForCity(city: City): MetroArea[] {
  const name = cityKey(city);
  if (name === "los angeles") {
    return LA_AREAS;
  }
  if (name === "san francisco") {
    return SF_AREAS;
  }
  return [];
}

function inBounds(
  lat: number,
  lon: number,
  bounds: NonNullable<MetroArea["bounds"]>,
) {
  return (
    lat >= bounds.minLat &&
    lat <= bounds.maxLat &&
    lon >= bounds.minLon &&
    lon <= bounds.maxLon
  );
}

function isCityCenter(
  roaster: Pick<LocalDirectoryRoaster, "latitude" | "longitude">,
  city: City,
) {
  return (
    roaster.latitude != null &&
    roaster.longitude != null &&
    Math.abs(roaster.latitude - city.latitude) < 0.0001 &&
    Math.abs(roaster.longitude - city.longitude) < 0.0001
  );
}

function areaIdByAlias(haystack: string, areas: MetroArea[]) {
  let best: { id: string; length: number } | null = null;
  for (const area of areas) {
    for (const alias of area.aliases) {
      if (!hasAlias(haystack, alias)) {
        continue;
      }
      if (!best || alias.length > best.length) {
        best = { id: area.id, length: alias.length };
      }
    }
  }
  return best?.id ?? null;
}

export function metroAreaIdForRoaster(
  roaster: Pick<
    LocalDirectoryRoaster,
    "location" | "latitude" | "longitude"
  >,
  city: City,
) {
  const areas = areasForCity(city);
  const haystack = fold(roaster.location ?? "");
  if (haystack) {
    const byAlias = areaIdByAlias(haystack, areas);
    if (byAlias) {
      return byAlias;
    }
  }

  const lat = roaster.latitude;
  const lon = roaster.longitude;
  if (
    typeof lat === "number" &&
    typeof lon === "number" &&
    !isCityCenter(roaster, city)
  ) {
    const byBounds = areas.find(
      (area) => area.bounds && inBounds(lat, lon, area.bounds),
    );
    if (byBounds) {
      return byBounds.id;
    }
  }

  return null;
}

export function roasterInMetroArea(
  roaster: Pick<
    LocalDirectoryRoaster,
    "location" | "latitude" | "longitude"
  >,
  city: City,
  areaId: string,
) {
  if (areaId === ALL_AREAS_ID) {
    return true;
  }
  const id = metroAreaIdForRoaster(roaster, city);
  if (areaId === OTHER_AREA_ID) {
    return id === null;
  }
  return id === areaId;
}

export function metroAreaOptions(
  roasters: LocalDirectoryRoaster[],
  city: City,
) {
  const areas = areasForCity(city);
  const counts = new Map<string, number>();
  let otherCount = 0;
  for (const roaster of roasters) {
    const id = metroAreaIdForRoaster(roaster, city);
    if (!id) {
      otherCount += 1;
      continue;
    }
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  return [
    { id: ALL_AREAS_ID, label: "all areas" },
    ...areas
      .filter((area) => (counts.get(area.id) ?? 0) > 0)
      .map((area) => ({ id: area.id, label: area.label })),
    ...(otherCount > 0 ? [{ id: OTHER_AREA_ID, label: "other nearby" }] : []),
  ];
}
