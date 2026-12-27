export type BaseLayer = "street" | "satellite";

const STORAGE_KEY = "safelink.baseLayer";

export function getBaseLayer(): BaseLayer {
  return localStorage.getItem(STORAGE_KEY) === "satellite" ? "satellite" : "street";
}

export function setBaseLayer(layer: BaseLayer): void {
  localStorage.setItem(STORAGE_KEY, layer);
}

/** Esri's World Imagery tile service - free, no API key, no account. Widely
 *  used by open-source projects for exactly this (non-commercial/low-volume
 *  satellite imagery); Esri asks for attribution, which is included. */
export const SATELLITE_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
export const SATELLITE_ATTRIBUTION = "Tiles &copy; Esri";
