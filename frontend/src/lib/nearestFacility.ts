import { haversineKm } from "./geo";
import type { HealthFacility } from "./healthFacilities";

export interface NearestMatch {
  facility: HealthFacility;
  distanceKm: number;
}

export function nearestOf(
  facilities: HealthFacility[],
  myPos: [number, number] | null,
  predicate: (f: HealthFacility) => boolean
): NearestMatch | null {
  if (!myPos) return null;
  let best: NearestMatch | null = null;
  for (const f of facilities) {
    if (!predicate(f)) continue;
    const distanceKm = haversineKm(myPos[0], myPos[1], f.lat, f.lng);
    if (!best || distanceKm < best.distanceKm) best = { facility: f, distanceKm };
  }
  return best;
}
