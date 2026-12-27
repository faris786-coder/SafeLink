export type BaseLayer = "street" | "satellite";

const STORAGE_KEY = "safelink.baseLayer";

export function getBaseLayer(): BaseLayer {
  return localStorage.getItem(STORAGE_KEY) === "satellite" ? "satellite" : "street";
}

export function setBaseLayer(layer: BaseLayer): void {
  localStorage.setItem(STORAGE_KEY, layer);
}

/** Esri's World Imagery/World Street Map tile services - free, no API key,
 *  no account. Widely used by open-source projects for exactly this
 *  (non-commercial/low-volume use); Esri asks for attribution, included.
 *  CartoDB's free basemaps (used here previously) started requiring an API
 *  key and silently served an "API KEY REQUIRED" watermark tile instead of
 *  erroring, which is why the Street layer moved to the same Esri service
 *  the Satellite layer already relies on - one less provider to trust. */
export const SATELLITE_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
export const SATELLITE_ATTRIBUTION = "Tiles &copy; Esri";

export const STREET_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";
export const STREET_ATTRIBUTION = "Tiles &copy; Esri";

/** Esri's free "reference" overlay - roads, borders, and place labels with
 *  a transparent background, meant to sit on top of World_Imagery. Without
 *  this, satellite mode is just unlabeled photography; with it, satellite
 *  behaves like Google Maps' "hybrid" view. */
export const SATELLITE_LABELS_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";
