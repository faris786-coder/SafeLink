export interface RouteResult {
  distanceKm: number;
  durationMin: number;
  /** [lng, lat] pairs, ready to feed straight into a GeoJSON LineString. */
  geometry: [number, number][];
}

/** Real road-network driving route via OSRM's free public demo server - no
 *  API key. Distinct from straight-line (haversine) distance: this follows
 *  actual roads. The public demo only serves the driving profile and has no
 *  live traffic or alternative-route data; for that, "Open in Maps" hands
 *  off to the device's own navigation app instead of reinventing it. */
export async function fetchDrivingRoute(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): Promise<RouteResult | null> {
  const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) return null;
    const data = await resp.json();
    const route = data?.routes?.[0];
    if (!route) return null;
    return {
      distanceKm: route.distance / 1000,
      durationMin: route.duration / 60,
      geometry: route.geometry?.coordinates ?? [],
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Universal maps deep link - opens whatever navigation app is installed
 *  (Google Maps, Apple Maps, etc.) for real turn-by-turn + live traffic,
 *  rather than trying to rebuild that in-app. */
export function externalNavUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}
