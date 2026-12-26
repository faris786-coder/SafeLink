/** Offline storage inspection/management for the Mesh Map's cached tiles and
 *  hospital lookups, surfaced in Settings > Map, Offline & Mesh Preferences. */

export interface StorageUsage {
  usageBytes: number;
  quotaBytes: number;
}

export async function getStorageUsage(): Promise<StorageUsage | null> {
  if (!navigator.storage?.estimate) return null;
  const estimate = await navigator.storage.estimate();
  return { usageBytes: estimate.usage ?? 0, quotaBytes: estimate.quota ?? 0 };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(1)} ${units[i]}`;
}

const MAP_TILE_CACHE = "safelink-map-tiles";
const HOSPITAL_CACHE = "safelink-hospital-lookup";
const SUBDOMAINS = ["a", "b", "c", "d"];

export async function clearMapCache(): Promise<void> {
  if (!("caches" in window)) return;
  await caches.delete(MAP_TILE_CACHE);
  await caches.delete(HOSPITAL_CACHE);
}

function lonLatToTile(lat: number, lng: number, zoom: number): [number, number] {
  const n = 2 ** zoom;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return [x, y];
}

/** Pre-fetches a real grid of basemap tiles (3 zoom levels, 5x5 around the
 *  given point) directly into Cache Storage, so "download city map" means
 *  something concrete instead of just waiting for the user to pan around. */
export async function refreshOfflineMapData(lat: number, lng: number): Promise<{ tilesCached: number }> {
  if (!("caches" in window)) return { tilesCached: 0 };
  const cache = await caches.open(MAP_TILE_CACHE);
  let count = 0;
  for (const zoom of [12, 13, 14]) {
    const [cx, cy] = lonLatToTile(lat, lng, zoom);
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        const x = cx + dx;
        const y = cy + dy;
        const subdomain = SUBDOMAINS[(x + y) % SUBDOMAINS.length];
        const url = `https://${subdomain}.basemaps.cartocdn.com/dark_all/${zoom}/${x}/${y}.png`;
        try {
          const resp = await fetch(url);
          if (resp.ok) {
            await cache.put(url, resp.clone());
            count++;
          }
        } catch {
          // Offline mid-refresh, or one tile failed - keep going with the rest.
        }
      }
    }
  }
  return { tilesCached: count };
}
