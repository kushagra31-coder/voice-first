// Geo helpers. MongoDB GeoJSON stores [lng, lat] — always convert through these helpers.

export type LatLng = { lat: number; lng: number };
export type GeoPoint = { type: "Point"; coordinates: [number, number] };

export function toPoint(lat: number, lng: number): GeoPoint {
  return { type: "Point", coordinates: [lng, lat] };
}

export function fromPoint(point: { coordinates: number[] }): LatLng {
  const [lng, lat] = point.coordinates;
  return { lat: lat!, lng: lng! };
}

const EARTH_RADIUS_M = 6_371_000;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in metres (haversine). */
export function distanceM(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/** Move `northKm` north and `eastKm` east from `center` (negative = south/west). Good enough for < 50 km. */
export function offsetKm(center: LatLng, northKm: number, eastKm: number): LatLng {
  const KM_PER_DEG_LAT = 111.32;
  return {
    lat: center.lat + northKm / KM_PER_DEG_LAT,
    lng: center.lng + eastKm / (KM_PER_DEG_LAT * Math.cos(rad(center.lat))),
  };
}
