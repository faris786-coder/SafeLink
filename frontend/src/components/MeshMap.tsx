import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";
import { MapContainer, Marker, Polyline, Popup, TileLayer } from "react-leaflet";
import type { Node } from "../types";

// Vite doesn't resolve Leaflet's default marker image paths automatically.
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

interface MeshMapProps {
  nodes: Node[];
  nodeColor: (nodeId: string) => string;
  nodeLabel: (nodeId: string) => string;
  nearestNeedyNodeId: string | null;
}

export function MeshMap({ nodes, nodeColor, nodeLabel, nearestNeedyNodeId }: MeshMapProps) {
  const [myPos, setMyPos] = useState<[number, number] | null>(null);

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => setMyPos([pos.coords.latitude, pos.coords.longitude]),
      () => {}
    );
  }, []);

  if (nodes.length === 0) return null;

  const center: [number, number] = myPos ?? [nodes[0].lat, nodes[0].lng];
  const needyNode = nodes.find((n) => n.id === nearestNeedyNodeId);

  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-gray-200 shadow-md dark:border-gray-800">
      <MapContainer center={center} zoom={12} style={{ height: "280px", width: "100%" }}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; OpenStreetMap contributors'
        />
        {myPos && (
          <Marker position={myPos}>
            <Popup>You are here</Popup>
          </Marker>
        )}
        {nodes.map((n) => (
          <Marker key={n.id} position={[n.lat, n.lng]}>
            <Popup>
              <strong>{n.name}</strong>
              <br />
              {nodeLabel(n.id)}
            </Popup>
          </Marker>
        ))}
        {myPos && needyNode && (
          <Polyline
            positions={[myPos, [needyNode.lat, needyNode.lng]]}
            pathOptions={{ color: nodeColor(needyNode.id), dashArray: "6 6" }}
          />
        )}
      </MapContainer>
    </div>
  );
}
