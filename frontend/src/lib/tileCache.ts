const RASTER_TILE_CACHE_NAME = "safelink-map-tiles";
const VECTOR_TILE_CACHE_NAME = "safelink-vector-tiles";

/** Real count of basemap tiles already cached by the service worker - not a
 *  guess. Lets the map's offline fallback card make an honest claim instead
 *  of a generic "may work offline" message. Sums both the 2D raster tile
 *  cache (Leaflet/CartoDB, Battery Saver tier) and the 3D vector tile cache
 *  (MapLibre/OpenFreeMap, High tier) since either could be the active map. */
export async function cachedTileCount(): Promise<number | null> {
  if (typeof caches === "undefined") return null;
  try {
    const counts = await Promise.all(
      [RASTER_TILE_CACHE_NAME, VECTOR_TILE_CACHE_NAME].map(async (name) => {
        const cache = await caches.open(name);
        return (await cache.keys()).length;
      })
    );
    return counts.reduce((a, b) => a + b, 0);
  } catch {
    return null;
  }
}
