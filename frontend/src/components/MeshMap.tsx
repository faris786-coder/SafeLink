import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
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
      map.flyToBounds(bounds, { padding: [50, 50], maxZoom: 15, duration: 2.4, easeLinearity: 0.15 });
    }, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

export function MeshMap({ nodes, stockByNode, height = "420px" }: MeshMapProps) {
  const [myPos, setMyPos] = useState<[number, number] | null>(null);

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => setMyPos([pos.coords.latitude, pos.coords.longitude]),
      () => {}
    );
  }, []);

  if (nodes.length === 0) return null;

  const points: [number, number][] = nodes.map((n) => [n.lat, n.lng]);
  const center = points[0];

  const needyNode = nodes.find((n) =>
    (stockByNode.get(n.id) ?? []).some((i) => i.status === "DEPLETED")
  );

  return (
    <div className="mb-4 h-full overflow-hidden rounded-xl border border-gray-800 bg-black shadow-md">
      <MapContainer
        center={center}
        zoom={2}
        zoomControl={false}
        style={{ height, width: "100%", background: "#000" }}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; OpenStreetMap, &copy; CARTO'
        />
        <CinematicFit points={myPos ? [...points, myPos] : points} />

        {myPos && (
          <CircleMarker
            center={myPos}
            radius={7}
            pathOptions={{ color: "#fb923c", weight: 2, fillColor: "#fb923c", fillOpacity: 0.9 }}
          >
            <Popup className="safelink-popup">You are here</Popup>
          </CircleMarker>
        )}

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
