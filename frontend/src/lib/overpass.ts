export type OsmFacilityType = "hospital" | "clinic" | "pharmacy";

export interface OsmHospital {
  id: string;
  name: string;
  lat: number;
  lng: number;
  type: OsmFacilityType;
}

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/** Queries OpenStreetMap's free Overpass API for real hospitals/clinics/
 *  pharmacies near a point. */
export async function fetchNearbyHospitals(
  lat: number,
  lng: number,
  radiusMeters = 15000
): Promise<OsmHospital[]> {
  // Round to ~1.1km precision - the lookup covers a 15km radius anyway, and
  // a GET with a stable URL is what lets the service worker's tile/lookup
  // cache actually hit on a repeat visit to roughly the same area.
  const rLat = lat.toFixed(2);
  const rLng = lng.toFixed(2);
  const query = `
    [out:json][timeout:25];
    (
      node["amenity"="hospital"](around:${radiusMeters},${rLat},${rLng});
      way["amenity"="hospital"](around:${radiusMeters},${rLat},${rLng});
      node["amenity"="clinic"](around:${radiusMeters},${rLat},${rLng});
      node["amenity"="pharmacy"](around:${radiusMeters},${rLat},${rLng});
    );
    out center;
  `;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  let resp: Response;
  try {
    resp = await fetch("https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(query), {
      method: "GET",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
  if (!resp.ok) throw new Error("Overpass query failed");
  const data: { elements: OverpassElement[] } = await resp.json();

  return data.elements
    .map((el): OsmHospital | null => {
      const point = el.type === "node" ? { lat: el.lat, lng: el.lon } : { lat: el.center?.lat, lng: el.center?.lon };
      if (point.lat == null || point.lng == null) return null;
      const amenity = el.tags?.amenity;
      const type: OsmFacilityType = amenity === "clinic" ? "clinic" : amenity === "pharmacy" ? "pharmacy" : "hospital";
      return {
        id: `osm-${el.type}-${el.id}`,
        name: el.tags?.name || el.tags?.["name:en"] || (type === "pharmacy" ? "Unnamed pharmacy" : "Unnamed hospital"),
        lat: point.lat,
        lng: point.lng,
        type,
      };
    })
    .filter((h): h is OsmHospital => h !== null);
}
