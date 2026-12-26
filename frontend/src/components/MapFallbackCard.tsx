import { IconLocation, IconRetry } from "./icons";

interface MapFallbackCardProps {
  online: boolean;
  cachedTileCount: number | null;
  locationDenied: boolean;
  onEnableLocation: () => void;
  onRetry: () => void;
}

/** Cream/white themed recovery card for the one case the Mesh Map's cinematic
 *  black/orange theme shouldn't cover up: a genuinely broken state (no
 *  connection, nothing cached yet) where showing a black void would look
 *  like the app crashed instead of like a deliberate dark map. */
export function MapFallbackCard({
  online,
  cachedTileCount,
  locationDenied,
  onEnableLocation,
  onRetry,
}: MapFallbackCardProps) {
  const hasCache = (cachedTileCount ?? 0) > 0;

  return (
    <div className="absolute inset-0 z-[1100] flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-xs rounded-xl border border-gray-200 bg-white p-5 text-center shadow-lg dark:border-gray-800 dark:bg-gray-900">
        <span className="text-3xl">📡</span>
        <p className="mt-2 font-serif text-base font-semibold">You're offline</p>
        <p className="mt-1 text-sm text-gray-500">
          {hasCache
            ? `Showing ${cachedTileCount} cached map tile(s) from your last visit here. Live tiles and hospital lookups need a connection.`
            : "No cached map tiles for this area yet. Live tiles need an internet connection."}
        </p>

        <div className="mt-4 flex flex-col gap-2">
          {locationDenied && (
            <button
              onClick={onEnableLocation}
              className="flex items-center justify-center gap-2 rounded-lg bg-brand-700 p-2.5 text-sm font-bold text-white"
            >
              <IconLocation className="h-4 w-4" />
              Enable Location
            </button>
          )}
          <button
            onClick={onRetry}
            className="flex items-center justify-center gap-2 rounded-lg bg-gray-800 p-2.5 text-sm font-bold text-white dark:bg-gray-700"
          >
            <IconRetry className="h-4 w-4" />
            Retry
          </button>
        </div>
        <p className="mt-3 text-[11px] text-gray-400">{online ? "Reconnected - tap Retry." : "Waiting for a connection..."}</p>
      </div>
    </div>
  );
}
