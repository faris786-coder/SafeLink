export type MapMode = "auto" | "2d" | "3d";

const STORAGE_KEY = "safelink.mapMode";

export function getMapMode(): MapMode {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === "2d" || stored === "3d" ? stored : "auto";
}

export function setMapMode(mode: MapMode): void {
  localStorage.setItem(STORAGE_KEY, mode);
}

/** Auto mode favors the simple, fast 2D map whenever there's any real
 *  reason to - offline (no point loading a live vector-tile style you can't
 *  fetch) or a Battery Saver-tier device. 3D is the "online and capable"
 *  default, not a forced one - the explicit 2d/3d override always wins. */
export function resolveEffectiveIs3D(mode: MapMode, online: boolean, deviceTierIsHigh: boolean): boolean {
  if (mode === "2d") return false;
  if (mode === "3d") return true;
  return online && deviceTierIsHigh;
}
