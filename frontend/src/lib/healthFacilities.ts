export type FacilityCategory =
  | "hospital"
  | "clinic"
  | "doctors"
  | "pharmacy"
  | "laboratory"
  | "blood_bank"
  | "dentist"
  | "optometrist";

export interface HealthFacility {
  id: string;
  name: string;
  lat: number;
  lng: number;
  category: FacilityCategory;
  /** Every field below is undefined unless OpenStreetMap actually has that
   *  tag - never fabricated, per the "don't invent facility data" rule. */
  phone?: string;
  website?: string;
  openingHours?: string;
  address?: string;
  emergency?: boolean;
}

export const CATEGORY_LABEL: Record<FacilityCategory, string> = {
  hospital: "Hospital",
  clinic: "Clinic",
  doctors: "Doctor",
  pharmacy: "Pharmacy",
  laboratory: "Laboratory",
  blood_bank: "Blood Bank",
  dentist: "Dentist",
  optometrist: "Eye Care",
};

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function classify(tags: Record<string, string>): FacilityCategory | null {
  const amenity = tags.amenity;
  const healthcare = tags.healthcare;
  const shop = tags.shop;
  if (amenity === "hospital") return "hospital";
  if (amenity === "clinic" || healthcare === "clinic") return "clinic";
  if (amenity === "doctors") return "doctors";
  if (amenity === "pharmacy") return "pharmacy";
  if (healthcare === "laboratory") return "laboratory";
  if (healthcare === "blood_donation") return "blood_bank";
  if (amenity === "dentist") return "dentist";
  if (healthcare === "optometrist" || shop === "optician") return "optometrist";
  return null;
}

function buildAddress(tags: Record<string, string>): string | undefined {
  if (tags["addr:full"]) return tags["addr:full"];
  const parts = [tags["addr:housenumber"], tags["addr:street"], tags["addr:city"]].filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : undefined;
}

/** Queries OpenStreetMap's free Overpass API for real healthcare facilities
 *  near a point, across every category this app understands. No API key,
 *  no account - but coverage is only as good as OSM's own tagging in the
 *  area, which varies a lot by region. */
export async function fetchNearbyFacilities(
  lat: number,
  lng: number,
  radiusMeters = 15000
): Promise<HealthFacility[]> {
  // Round to ~1.1km precision so a GET with a stable URL lets the service
  // worker's cache actually hit on a repeat visit to roughly the same area.
  const rLat = lat.toFixed(2);
  const rLng = lng.toFixed(2);
  const around = `around:${radiusMeters},${rLat},${rLng}`;
  const query = `
    [out:json][timeout:25];
    (
      node["amenity"="hospital"](${around});
      way["amenity"="hospital"](${around});
      node["amenity"="clinic"](${around});
      way["amenity"="clinic"](${around});
      node["healthcare"="clinic"](${around});
      node["amenity"="doctors"](${around});
      node["amenity"="pharmacy"](${around});
      node["healthcare"="laboratory"](${around});
      node["healthcare"="blood_donation"](${around});
      node["amenity"="dentist"](${around});
      node["healthcare"="optometrist"](${around});
      node["shop"="optician"](${around});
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

  const seen = new Set<string>();
  const results: HealthFacility[] = [];
  for (const el of data.elements) {
    const tags = el.tags ?? {};
    const category = classify(tags);
    if (!category) continue;
    const point = el.type === "node" ? { lat: el.lat, lng: el.lon } : { lat: el.center?.lat, lng: el.center?.lon };
    if (point.lat == null || point.lng == null) continue;

    const name = tags.name || tags["name:en"] || `Unnamed ${CATEGORY_LABEL[category].toLowerCase()}`;
    // De-dupe near-identical entries (a node + way for the same place is
    // common in OSM) by name+rounded-location.
    const dedupeKey = `${name}|${point.lat.toFixed(3)}|${point.lng.toFixed(3)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    results.push({
      id: `osm-${el.type}-${el.id}`,
      name,
      lat: point.lat,
      lng: point.lng,
      category,
      phone: tags.phone || tags["contact:phone"],
      website: tags.website || tags["contact:website"],
      openingHours: tags.opening_hours,
      address: buildAddress(tags),
      emergency: tags.emergency === "yes",
    });
  }
  return results;
}
