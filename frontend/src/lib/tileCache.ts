const TILE_CACHE_NAME = "safelink-map-tiles";

/** Real count of basemap tiles already cached by the service worker - not a
 *  guess. Lets the map's offline fallback card make an honest claim instead
 *  of a generic "may work offline" message. */
export async function cachedTileCount(): Promise<number | null> {
  if (typeof caches === "undefined") return null;
  try {
    const cache = await caches.open(TILE_CACHE_NAME);
    const keys = await cache.keys();
    return keys.length;
  } catch {
    return null;
  }
}
