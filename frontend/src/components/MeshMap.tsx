import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import type { BaseLayer } from "../lib/baseLayer";
import { SATELLITE_ATTRIBUTION, SATELLITE_TILE_URL } from "../lib/baseLayer";
import { cachedTileCount } from "../lib/tileCache";
import { CATEGORY_COLOR, CATEGORY_GLYPH, createPinIcon, PIN_COLORS } from "../lib/mapPins";
import type { HealthFacility } from "../lib/healthFacilities";
import { MapFallbackCard } from "./MapFallbackCard";
import { NearbyFacilitiesList } from "./NearbyFacilitiesList";
import type { Node, StockItemRead, StockStatus } from "../types";

const SEVERITY: Record<StockStatus, number> = { AVAILABLE: 0, LOW: 1, DEPLETED: 2 };

function worstPinColor(items: StockItemRead[]): string {
  if (items.length === 0) return PIN_COLORS.meshUnknown;
  const worst = items.reduce((a, b) => (SEVERITY[b.status] > SEVERITY[a.status] ? b : a));
  return worst.status === "AVAILABLE" ? PIN_COLORS.meshAvailable : worst.status === "LOW" ? PIN_COLORS.meshLow : PIN_COLORS.meshDepleted;
}

const STATUS_DOT: Record<StockStatus, string> = {
  AVAILABLE: "#22c55e",
  LOW: "#f59e0b",
  DEPLETED: "#ef4444",
};

interface MeshMapProps {
  nodes: Node[];
  stockByNode: Map<string, StockItemRead[]>;
  facilities: HealthFacility[];
  myPos: [number, number] | null;
  locationError: string | null;
  locating: boolean;
  requestLocation: () => void;
  baseLayer: BaseLayer;
  routeGeometry: [number, number][] | null; // [lng, lat] pairs
  onSelectFacility: (facility: HealthFacility) => void;
  flyTarget: [number, number] | null;
  onFlyTo: (lat: number, lng: number) => void;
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

function FlyToTarget({ target }: { target: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, 16, { duration: 1.2 });
  }, [target, map]);
  return null;
}

const DEFAULT_CENTER: [number, number] = [31.5497, 74.3436];

export function MeshMap({
  nodes,
  stockByNode,
  facilities,
  myPos,
  locationError,
  locating,
  requestLocation,
  baseLayer,
  routeGeometry,
  onSelectFacility,
  flyTarget,
  onFlyTo,
}: MeshMapProps) {
  const online = useOnlineStatus();
  const [tileErrorCount, setTileErrorCount] = useState(0);
  const [cachedTiles, setCachedTiles] = useState<number | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const nodePoints: [number, number][] = nodes.map((n) => [n.lat, n.lng]);
  const facilityPoints: [number, number][] = facilities.map((f) => [f.lat, f.lng]);
  const fallbackCenter: [number, number] = myPos ?? nodePoints[0] ?? DEFAULT_CENTER;
  const allPoints = myPos ? [...nodePoints, ...facilityPoints, myPos] : [...nodePoints, ...facilityPoints];

  useEffect(() => {
    cachedTileCount().then(setCachedTiles);
  }, [retryKey]);

  const needyNode = nodes.find((n) => (stockByNode.get(n.id) ?? []).some((i) => i.status === "DEPLETED"));
  const showFallback = !online && tileErrorCount > 0;
  const routeLatLngs: [number, number][] = routeGeometry?.map(([lng, lat]) => [lat, lng]) ?? [];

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
        style={{ height: "100%", width: "100%", background: "#000" }}
      >
        {baseLayer === "satellite" ? (
          <TileLayer
            url={SATELLITE_TILE_URL}
            attribution={SATELLITE_ATTRIBUTION}
            eventHandlers={{ tileerror: () => setTileErrorCount((c) => c + 1), tileload: () => setTileErrorCount(0) }}
          />
        ) : (
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            attribution='&copy; OpenStreetMap, &copy; CARTO'
            eventHandlers={{ tileerror: () => setTileErrorCount((c) => c + 1), tileload: () => setTileErrorCount(0) }}
          />
        )}
        <CinematicFit points={allPoints} />
        <FlyToTarget target={flyTarget} />

        {myPos && (
          <CircleMarker
            center={myPos}
            radius={7}
            pathOptions={{ color: "#fb923c", weight: 2, fillColor: "#fb923c", fillOpacity: 0.9 }}
          >
            <Popup className="safelink-popup">You are here</Popup>
          </CircleMarker>
        )}

        {/* Real hospitals/clinics/pharmacies/labs/etc from OpenStreetMap. */}
        {facilities.map((f) => (
          <Marker
            key={f.id}
            position={[f.lat, f.lng]}
            icon={createPinIcon(CATEGORY_COLOR[f.category], CATEGORY_GLYPH[f.category])}
            eventHandlers={{ click: () => onSelectFacility(f) }}
          >
            <Popup minWidth={160} className="safelink-popup">
              <strong>{f.name}</strong>
              <div className="text-xs text-gray-400">From OpenStreetMap - tap pin for full details.</div>
            </Popup>
          </Marker>
        ))}

        {nodes.map((n) => {
          const items = stockByNode.get(n.id) ?? [];
          return (
            <Marker key={n.id} position={[n.lat, n.lng]} icon={createPinIcon(worstPinColor(items), "H")}>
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
                        style={{ backgroundColor: STATUS_DOT[i.status] }}
                      />
                      <strong>{i.item}</strong>: {i.status.toLowerCase()}
                    </div>
                  ))}
                </div>
              </Popup>
            </Marker>
          );
        })}

        {myPos && needyNode && (
          <Polyline
            positions={[myPos, [needyNode.lat, needyNode.lng]]}
            pathOptions={{ color: "#ef4444", dashArray: "6 6" }}
          />
        )}

        {routeLatLngs.length > 1 && (
          <Polyline positions={routeLatLngs} pathOptions={{ color: "#2563eb", weight: 5, opacity: 0.85 }} />
        )}
      </MapContainer>

      <NearbyFacilitiesList nodes={nodes} stockByNode={stockByNode} myPos={myPos} onSelect={onFlyTo} dark />
    </div>
  );
}
