export interface OsmHospital {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/** Queries OpenStreetMap's free Overpass API for real hospitals/clinics near a point. */
export async function fetchNearbyHospitals(
  lat: number,
  lng: number,
  radiusMeters = 15000
): Promise<OsmHospital[]> {
  const query = `
    [out:json][timeout:25];
    (
      node["amenity"="hospital"](around:${radiusMeters},${lat},${lng});
      way["amenity"="hospital"](around:${radiusMeters},${lat},${lng});
      node["amenity"="clinic"](around:${radiusMeters},${lat},${lng});
    );
    out center;
  `;

  const resp = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    body: "data=" + encodeURIComponent(query),
  });
  if (!resp.ok) throw new Error("Overpass query failed");
  const data: { elements: OverpassElement[] } = await resp.json();

  return data.elements
    .map((el): OsmHospital | null => {
      const point = el.type === "node" ? { lat: el.lat, lng: el.lon } : { lat: el.center?.lat, lng: el.center?.lon };
      if (point.lat == null || point.lng == null) return null;
      return {
        id: `osm-${el.type}-${el.id}`,
        name: el.tags?.name || el.tags?.["name:en"] || "Unnamed hospital",
        lat: point.lat,
        lng: point.lng,
      };
    })
    .filter((h): h is OsmHospital => h !== null);
}
