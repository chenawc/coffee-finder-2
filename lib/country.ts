const COUNTRY_CODES: Record<string, string> = {
  "united states": "US",
  "united states of america": "US",
  usa: "US",
  america: "US",
  canada: "CA",
  mexico: "MX",
  "united kingdom": "GB",
  uk: "GB",
  england: "GB",
  scotland: "GB",
  wales: "GB",
  ireland: "IE",
  australia: "AU",
  "new zealand": "NZ",
  germany: "DE",
  france: "FR",
  italy: "IT",
  spain: "ES",
  netherlands: "NL",
  belgium: "BE",
  sweden: "SE",
  norway: "NO",
  denmark: "DK",
  finland: "FI",
  switzerland: "CH",
  austria: "AT",
  portugal: "PT",
  japan: "JP",
  "south korea": "KR",
  korea: "KR",
  brazil: "BR",
  colombia: "CO",
  ethiopia: "ET",
  kenya: "KE",
  india: "IN",
  singapore: "SG",
};

export function countryToIso(country: string) {
  const trimmed = country.trim();
  if (/^[A-Za-z]{2}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }

  return COUNTRY_CODES[trimmed.toLowerCase()] ?? "US";
}
