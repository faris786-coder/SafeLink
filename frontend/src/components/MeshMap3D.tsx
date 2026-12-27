import { GeoJSONSource, Map as MaplibreMap, type MapLayerMouseEvent, Popup } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import { useMyLocation } from "../hooks/useMyLocation";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { PIN_COLORS } from "../lib/mapPins";
import { fetchNearbyHospitals, type OsmHospital } from "../lib/overpass";
import { MapFallbackCard } from "./MapFallbackCard";
import { NearbyFacilitiesList } from "./NearbyFacilitiesList";
import { cachedTileCount } from "../lib/tileCache";
import type { Node, StockItemRead, StockStatus } from "../types";

/**
 * OpenFreeMap's free, no-API-key "liberty" style already ships a proper
 * fill-extrusion building-3d layer (render_min_height/render_height from
 * OpenMapTiles' building source-layer) - we don't need to hand-build 3D
 * buildings, just load this style and pitch the camera.
 */
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const DEFAULT_CENTER: [number, number] = [74.3436, 31.5497]; // [lng, lat]

const SEVERITY: Record<StockStatus, number> = { AVAILABLE: 0, LOW: 1, DEPLETED: 2 };
const STATUS_COLOR: Record<StockStatus, string> = {
  AVAILABLE: "#22c55e",
  LOW: "#f59e0b",
  DEPLETED: "#ef4444",
};

function worstColor(items: StockItemRead[]): string {
  if (items.length === 0) return "#6b7280";
  const worst = items.reduce((a, b) => (SEVERITY[b.status] > SEVERITY[a.status] ? b : a));
  return STATUS_COLOR[worst.status];
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c));
}

interface Props {
  nodes: Node[];
  stockByNode: Map<string, StockItemRead[]>;
}

/** 3D cinematic Mesh Map - GPU vector-tile rendering via MapLibre GL instead
 *  of Leaflet's raster tiles + DOM markers, for the "High" device tier. Always
 *  fills its nearest positioned ancestor (absolute + inset-0) rather than a
 *  passed height, since percentage heights don't reliably propagate through a
 *  min-height flex chain - the caller just needs to be position:relative
 *  with a real size. */
export function MeshMap3D({ nodes, stockByNode }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MaplibreMap | null>(null);
  const { position: myPos, error: locationError, loading: locating, request: requestLocation } = useMyLocation();
  const online = useOnlineStatus();
  const [tileErrorCount, setTileErrorCount] = useState(0);
  const [cachedTiles, setCachedTiles] = useState<number | null>(null);
  const [flownOnce, setFlownOnce] = useState(false);
  const [osmHospitals, setOsmHospitals] = useState<OsmHospital[]>([]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new MaplibreMap({
      container: containerRef.current,
      style: STYLE_URL,
      center: DEFAULT_CENTER,
      zoom: 2,
      pitch: 0,
      attributionControl: false,
    });
    mapRef.current = map;

    map.on("error", () => setTileErrorCount((c) => c + 1));
    map.on("load", () => setTileErrorCount(0));

    map.on("load", () => {
      map.addSource("mesh-nodes", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "mesh-nodes-circle",
        type: "circle",
        source: "mesh-nodes",
        paint: {
          "circle-radius": 10,
          "circle-color": ["get", "color"],
          "circle-stroke-width": 2,
          "circle-stroke-color": "#1a1a1a",
        },
      });

      map.addSource("osm-hospitals", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "osm-hospitals-circle",
        type: "circle",
        source: "osm-hospitals",
        paint: {
          "circle-radius": 6,
          "circle-color": [
            "match",
            ["get", "facilityType"],
            "clinic",
            PIN_COLORS.clinic,
            "pharmacy",
            PIN_COLORS.pharmacy,
            PIN_COLORS.hospital,
          ],
          "circle-stroke-width": 2,
          "circle-stroke-color": "#ffffff",
        },
      });

      map.addSource("needy-route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "needy-route-line",
        type: "line",
        source: "needy-route",
        paint: { "line-color": "#ef4444", "line-width": 2, "line-dasharray": [2, 2] },
      });

      map.addSource("my-location", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "my-location-circle",
        type: "circle",
        source: "my-location",
        paint: {
          "circle-radius": 7,
          "circle-color": "#fb923c",
          "circle-stroke-width": 2,
          "circle-stroke-color": "#ffffff",
        },
      });

      for (const layerId of ["mesh-nodes-circle", "osm-hospitals-circle"]) {
        map.on("click", layerId, (e: MapLayerMouseEvent) => {
          const f = e.features?.[0];
          if (!f || f.geometry.type !== "Point") return;
          new Popup({ className: "safelink-popup" })
            .setLngLat(f.geometry.coordinates as [number, number])
            .setHTML(String(f.properties?.popupHtml ?? ""))
            .addTo(map);
        });
        map.on("mouseenter", layerId, () => (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", layerId, () => (map.getCanvas().style.cursor = ""));
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    cachedTileCount().then(setCachedTiles);
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const setData = () => {
      const src = map.getSource("mesh-nodes") as GeoJSONSource | undefined;
      if (!src) return;
      src.setData({
        type: "FeatureCollection",
        features: nodes.map((n) => {
          const items = stockByNode.get(n.id) ?? [];
          const rows = items
            .map(
              (i) =>
                `<div style="display:flex;align-items:center;gap:6px;font-size:11px"><span style="width:8px;height:8px;border-radius:50%;background:${STATUS_COLOR[i.status]}"></span><strong>${i.item}</strong>: ${i.status.toLowerCase()}</div>`
            )
            .join("");
          const popupHtml = `<strong>${escapeHtml(n.name)}</strong>${n.contact_phone ? `<div style="font-size:11px">${escapeHtml(n.contact_phone)}</div>` : ""}<hr style="margin:4px 0;border-color:#444"/>${rows || '<div style="font-size:11px">No reports yet.</div>'}`;
          return {
            type: "Feature" as const,
            geometry: { type: "Point" as const, coordinates: [n.lng, n.lat] },
            properties: { color: worstColor(items), popupHtml },
          };
        }),
      });

      const needyNode = nodes.find((n) => (stockByNode.get(n.id) ?? []).some((i) => i.status === "DEPLETED"));
      const routeSrc = map.getSource("needy-route") as GeoJSONSource | undefined;
      routeSrc?.setData({
        type: "FeatureCollection",
        features:
          myPos && needyNode
            ? [
                {
                  type: "Feature",
                  geometry: {
                    type: "LineString",
                    coordinates: [
                      [myPos[1], myPos[0]],
                      [needyNode.lng, needyNode.lat],
                    ],
                  },
                  properties: {},
                },
              ]
            : [],
      });
    };
    if (map.isStyleLoaded()) setData();
    else map.once("load", setData);
  }, [nodes, stockByNode, myPos]);

  useEffect(() => {
    if (!myPos) return;
    fetchNearbyHospitals(myPos[0], myPos[1])
      .then((hospitals) => {
        setOsmHospitals(hospitals);
        const map = mapRef.current;
        if (!map) return;
        const setData = () => {
          const src = map.getSource("osm-hospitals") as GeoJSONSource | undefined;
          src?.setData({
            type: "FeatureCollection",
            features: hospitals.map((h) => ({
              type: "Feature" as const,
              geometry: { type: "Point" as const, coordinates: [h.lng, h.lat] },
              properties: {
                facilityType: h.type,
                popupHtml: `<strong>${escapeHtml(h.name)}</strong><div style="font-size:11px;opacity:.7">${h.type} - from OpenStreetMap, not yet on the mesh.</div>`,
              },
            })),
          });
        };
        if (map.isStyleLoaded()) setData();
        else map.once("load", setData);
      })
      .catch(() => {});
  }, [myPos]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !myPos) return;
    const setData = () => {
      const src = map.getSource("my-location") as GeoJSONSource | undefined;
      src?.setData({
        type: "FeatureCollection",
        features: [
          { type: "Feature", geometry: { type: "Point", coordinates: [myPos[1], myPos[0]] }, properties: {} },
        ],
      });
    };
    if (map.isStyleLoaded()) setData();
    else map.once("load", setData);
  }, [myPos]);

  // Cinematic "from the sky" swoop into whatever we know about, once.
  useEffect(() => {
    if (flownOnce) return;
    const map = mapRef.current;
    if (!map) return;
    const target: [number, number] = myPos
      ? [myPos[1], myPos[0]]
      : nodes[0]
        ? [nodes[0].lng, nodes[0].lat]
        : DEFAULT_CENTER;
    if (!myPos && nodes.length === 0) return; // wait for something real to point at

    const doFly = () => {
      map.flyTo({ center: target, zoom: 16.5, pitch: 58, bearing: -17, duration: 2600, essential: true });
      setFlownOnce(true);
    };
    if (map.isStyleLoaded()) doFly();
    else map.once("load", doFly);
  }, [myPos, nodes, flownOnce]);

  const showFallback = !online && tileErrorCount > 0;

  return (
    <div className="absolute inset-0 overflow-hidden rounded-xl border border-gray-800 bg-black shadow-md">
      {!myPos && !showFallback && (
        <div className="absolute inset-x-0 top-0 z-[5] flex justify-center p-2">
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
          onRetry={() => setTileErrorCount(0)}
        />
      )}
      {/* Plain percentage sizing, not position:absolute - MapLibre forces its
          own `position: relative` inline style onto this exact element
          (container.style.position), which would always beat a Tailwind
          `absolute` class here. The outer wrapper is the one that's actually
          absolutely positioned against the page layout; this just needs a
          definite height to resolve against, which that wrapper now has. */}
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />

      <NearbyFacilitiesList
        nodes={nodes}
        stockByNode={stockByNode}
        osmFacilities={osmHospitals}
        myPos={myPos}
        onSelect={(lat, lng) => mapRef.current?.flyTo({ center: [lng, lat], zoom: 16.5, pitch: 58, duration: 1200 })}
        dark
      />
    </div>
  );
}
