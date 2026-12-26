import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import { useMyLocation } from "../hooks/useMyLocation";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { MapFallbackCard } from "./MapFallbackCard";
import { cachedTileCount } from "../lib/tileCache";
import { fetchNearbyHospitals, type OsmHospital } from "../lib/overpass";
import type { Node, StockItemRead, StockStatus } from "../types";

// Vite doesn't resolve Leaflet's default marker image paths automatically.
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const SEVERITY: Record<StockStatus, number> = { AVAILABLE: 0, LOW: 1, DEPLETED: 2 };
const STATUS_COLOR: Record<StockStatus, string> = {
  AVAILABLE: "#22c55e",
  LOW: "#f59e0b",
  DEPLETED: "#ef4444",
};

function worstColor(items: StockItemRead[]): string {
  if (items.length === 0) return "#6b7280"; // gray - no reports at all
  const worst = items.reduce((a, b) => (SEVERITY[b.status] > SEVERITY[a.status] ? b : a));
  return STATUS_COLOR[worst.status];
}

interface MeshMapProps {
  nodes: Node[];
  stockByNode: Map<string, StockItemRead[]>;
  height?: string;
}

/** Cinematic "from the sky" zoom-in on first load, like a satellite swoop. */
function CinematicFit({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    const bounds = points.length === 1 ? L.latLngBounds(points[0], points[0]) : L.latLngBounds(points);
    const timer = setTimeout(() => {
      map.flyToBounds(bounds, { padding: [50, 50], maxZoom: 14, duration: 2.4, easeLinearity: 0.15 });
    }, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points.length]);
  return null;
}

const DEFAULT_CENTER: [number, number] = [31.5497, 74.3436];

export function MeshMap({ nodes, stockByNode, height = "420px" }: MeshMapProps) {
  const { position: myPos, error: locationError, loading: locating, request: requestLocation } =
    useMyLocation();
  const [osmHospitals, setOsmHospitals] = useState<OsmHospital[]>([]);
  const online = useOnlineStatus();
  const [tileErrorCount, setTileErrorCount] = useState(0);
  const [cachedTiles, setCachedTiles] = useState<number | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const nodePoints: [number, number][] = nodes.map((n) => [n.lat, n.lng]);
  const fallbackCenter: [number, number] = myPos ?? nodePoints[0] ?? DEFAULT_CENTER;

  // Every real hospital/clinic nearby, from OpenStreetMap - not just the ones
  // you've registered as live-reporting nodes. Runs off the real GPS fix once
  // available, but falls back to a sane default center so the map always
  // shows something real instead of staying zoomed out to the whole world.
  useEffect(() => {
    fetchNearbyHospitals(fallbackCenter[0], fallbackCenter[1])
      .then(setOsmHospitals)
      .catch(() => setOsmHospitals([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fallbackCenter[0], fallbackCenter[1], retryKey]);

  useEffect(() => {
    cachedTileCount().then(setCachedTiles);
  }, [retryKey]);

  const osmPoints: [number, number][] = osmHospitals.map((h) => [h.lat, h.lng]);
  const allPoints = myPos ? [...nodePoints, ...osmPoints, myPos] : [...nodePoints, ...osmPoints];

  const needyNode = nodes.find((n) =>
    (stockByNode.get(n.id) ?? []).some((i) => i.status === "DEPLETED")
  );

  // A genuinely broken state (offline, nothing painted yet) should show a
  // readable recovery card instead of a black void that looks like a crash.
  const showFallback = !online && tileErrorCount > 0;

  return (
    <div className="relative mb-4 h-full overflow-hidden rounded-xl border border-gray-800 bg-black shadow-md">
      {!myPos && !showFallback && (
        <div className="absolute inset-x-0 top-0 z-[1000] flex justify-center p-2">
          {locating ? (
            <span className="rounded-full bg-black/80 px-3 py-1.5 text-xs text-gray-300">
              Finding hospitals near you...
            </span>
          ) : (
            <button
              onClick={requestLocation}
              className="rounded-full bg-brand-700 px-3 py-1.5 text-xs font-bold text-white shadow-md"
            >
              {locationError ? "Location denied — tap to allow" : "Turn on location to see nearby hospitals"}
            </button>
          )}
        </div>
      )}

      {showFallback && (
        <MapFallbackCard
          online={online}
          cachedTileCount={cachedTiles}
          locationDenied={!myPos}
          onEnableLocation={requestLocation}
          onRetry={() => {
            setTileErrorCount(0);
            setRetryKey((k) => k + 1);
          }}
        />
      )}

      <MapContainer
        key={retryKey}
        center={fallbackCenter}
        zoom={13}
        zoomControl={false}
        style={{ height, width: "100%", background: "#000" }}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; OpenStreetMap, &copy; CARTO'
          eventHandlers={{
            tileerror: () => setTileErrorCount((c) => c + 1),
            tileload: () => setTileErrorCount(0),
          }}
        />
        <CinematicFit points={allPoints} />

        {myPos && (
          <CircleMarker
            center={myPos}
            radius={7}
            pathOptions={{ color: "#fb923c", weight: 2, fillColor: "#fb923c", fillOpacity: 0.9 }}
          >
            <Popup className="safelink-popup">You are here</Popup>
          </CircleMarker>
        )}

        {/* Real hospitals/clinics from OpenStreetMap - no live stock data, just location. */}
        {osmHospitals.map((h) => (
          <CircleMarker
            key={h.id}
            center={[h.lat, h.lng]}
            radius={6}
            pathOptions={{ color: "#60a5fa", weight: 2, fillColor: "#1e3a8a", fillOpacity: 0.7 }}
          >
            <Popup minWidth={160} className="safelink-popup">
              <strong>{h.name}</strong>
              <div className="text-xs text-gray-400">
                From OpenStreetMap — not yet on the mesh, no live stock data.
              </div>
            </Popup>
          </CircleMarker>
        ))}

        {nodes.map((n) => {
          const items = stockByNode.get(n.id) ?? [];
          return (
            <CircleMarker
              key={n.id}
              center={[n.lat, n.lng]}
              radius={11}
              pathOptions={{
                color: "#1a1a1a",
                weight: 2,
                fillColor: worstColor(items),
                fillOpacity: 0.95,
              }}
            >
              <Popup minWidth={180} className="safelink-popup">
                <strong>{n.name}</strong>
                {n.contact_phone && <div className="text-xs">{n.contact_phone}</div>}
                <hr className="my-1 border-gray-700" />
                {items.length === 0 && <div className="text-xs">No reports yet.</div>}
                <div className="flex flex-col gap-0.5">
                  {items.map((i) => (
                    <div key={i.id} className="flex items-center gap-1.5 text-xs">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: STATUS_COLOR[i.status] }}
                      />
                      <strong>{i.item}</strong>: {i.status.toLowerCase()}
                    </div>
                  ))}
                </div>
              </Popup>
            </CircleMarker>
          );
        })}

        {myPos && needyNode && (
          <Polyline
            positions={[myPos, [needyNode.lat, needyNode.lng]]}
            pathOptions={{ color: "#ef4444", dashArray: "6 6" }}
          />
        )}
      </MapContainer>
    </div>
  );
}
