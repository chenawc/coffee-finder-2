export const NEARBY_RADIUS_MILES = 25;
export const PHOTON_TIMEOUT_MS = 8000;

const EARTH_MILES = 3958.8;

function toRadians(degrees: number) {
  return (degrees * Math.PI) / 180;
}

export function milesToMeters(miles: number) {
  return miles * 1609.344;
}

export function haversineMiles(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number },
) {
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_MILES * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function boundingBox(
  origin: { latitude: number; longitude: number },
  radiusMiles: number,
) {
  const latDelta = radiusMiles / 69;
  const lonDelta =
    radiusMiles / (69 * Math.max(0.2, Math.cos(toRadians(origin.latitude))));

  return {
    minLon: origin.longitude - lonDelta,
    minLat: origin.latitude - latDelta,
    maxLon: origin.longitude + lonDelta,
    maxLat: origin.latitude + latDelta,
  };
}
