import { GeoJSONSource, Map as MaplibreMap, type MapLayerMouseEvent, type StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import type { BaseLayer } from "../lib/baseLayer";
import { SATELLITE_LABELS_TILE_URL, SATELLITE_TILE_URL } from "../lib/baseLayer";
import { CATEGORY_COLOR } from "../lib/mapPins";
import type { HealthFacility } from "../lib/healthFacilities";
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

/** Plain raster-only style for the Satellite toggle - Esri World Imagery,
 *  free, no API key. Buildings/pitch don't apply to a flat raster image. */
const SATELLITE_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    satellite: {
      type: "raster",
      tiles: [SATELLITE_TILE_URL],
      tileSize: 256,
      attribution: "Tiles &copy; Esri",
    },
    // Transparent roads/borders/place-name overlay on top of the raw
    // imagery - without it satellite mode is just unlabeled photography.
    "satellite-labels": {
      type: "raster",
      tiles: [SATELLITE_LABELS_TILE_URL],
      tileSize: 256,
    },
  },
  layers: [
    { id: "satellite", type: "raster", source: "satellite" },
    { id: "satellite-labels", type: "raster", source: "satellite-labels" },
  ],
};

const DEFAULT_CENTER: [number, number] = [74.3436, 31.5497]; // [lng, lat]

const SEVERITY: Record<StockStatus, number> = { HIGH: 0, MEDIUM: 1, LOW: 2, DEPLETED: 3 };
const STATUS_COLOR: Record<StockStatus, string> = {
  HIGH: "#22c55e",
  MEDIUM: "#eab308",
  LOW: "#f97316",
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

const FACILITY_COLOR_MATCH = [
  "match",
  ["get", "category"],
  ...Object.entries(CATEGORY_COLOR).flatMap(([k, v]) => [k, v]),
  "#1e3a8a",
];

/** 3D cinematic Mesh Map - GPU vector-tile rendering via MapLibre GL instead
 *  of Leaflet's raster tiles + DOM markers, for the "High" device tier. Always
 *  fills its nearest positioned ancestor (absolute + inset-0) rather than a
 *  passed height, since percentage heights don't reliably propagate through a
 *  min-height flex chain - the caller just needs to be position:relative
 *  with a real size. */
export function MeshMap3D({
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
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MaplibreMap | null>(null);
  const online = useOnlineStatus();
  const [tileErrorCount, setTileErrorCount] = useState(0);
  const [cachedTiles, setCachedTiles] = useState<number | null>(null);
  const [flownOnce, setFlownOnce] = useState(false);

  function addCustomLayers(map: MaplibreMap) {
    if (!map.getSource("mesh-nodes")) {
      map.addSource("mesh-nodes", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "mesh-nodes-circle",
        type: "circle",
        source: "mesh-nodes",
        paint: { "circle-radius": 10, "circle-color": ["get", "color"], "circle-stroke-width": 2, "circle-stroke-color": "#1a1a1a" },
      });
    }
    if (!map.getSource("facilities")) {
      // Clustering built into the GeoJSON source itself - a dense city can
      // easily have 100+ pins across all 8 categories, which would otherwise
      // overlap into an unreadable blob at lower zoom levels.
      map.addSource("facilities", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        cluster: true,
        clusterMaxZoom: 15,
        clusterRadius: 50,
      });
      map.addLayer({
        id: "facilities-cluster-circle",
        type: "circle",
        source: "facilities",
        filter: ["has", "point_count"],
        paint: {
          "circle-radius": ["step", ["get", "point_count"], 14, 10, 18, 25, 24],
          "circle-color": "#1e3a8a",
          "circle-stroke-width": 2,
          "circle-stroke-color": "#ffffff",
        },
      });
      map.addLayer({
        id: "facilities-cluster-count",
        type: "symbol",
        source: "facilities",
        filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 12, "text-font": ["Noto Sans Bold"] },
        paint: { "text-color": "#ffffff" },
      });
      map.addLayer({
        id: "facilities-circle",
        type: "circle",
        source: "facilities",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-radius": 6,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          "circle-color": FACILITY_COLOR_MATCH as any,
          "circle-stroke-width": 2,
          "circle-stroke-color": "#ffffff",
        },
      });
      map.on("click", "facilities-cluster-circle", async (e: MapLayerMouseEvent) => {
        const feature = e.features?.[0];
        const clusterId = feature?.properties?.cluster_id;
        if (clusterId == null) return;
        const source = map.getSource("facilities") as GeoJSONSource;
        const zoom = await source.getClusterExpansionZoom(clusterId);
        const geometry = feature!.geometry;
        if (geometry.type !== "Point") return;
        const [lng, lat] = geometry.coordinates;
        map.easeTo({ center: [lng, lat], zoom });
      });
      map.on("mouseenter", "facilities-cluster-circle", () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", "facilities-cluster-circle", () => (map.getCanvas().style.cursor = ""));
    }
    if (!map.getSource("needy-route")) {
      map.addSource("needy-route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "needy-route-line",
        type: "line",
        source: "needy-route",
        paint: { "line-color": "#ef4444", "line-width": 2, "line-dasharray": [2, 2] },
      });
    }
    if (!map.getSource("route")) {
      map.addSource("route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "route-line",
        type: "line",
        source: "route",
        paint: { "line-color": "#2563eb", "line-width": 5, "line-opacity": 0.85 },
      });
    }
    if (!map.getSource("my-location")) {
      map.addSource("my-location", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "my-location-circle",
        type: "circle",
        source: "my-location",
        paint: { "circle-radius": 7, "circle-color": "#fb923c", "circle-stroke-width": 2, "circle-stroke-color": "#ffffff" },
      });
    }

    for (const layerId of ["mesh-nodes-circle", "facilities-circle"]) {
      map.on("click", layerId, (e: MapLayerMouseEvent) => {
        const f = e.features?.[0];
        if (!f) return;
        if (layerId === "facilities-circle" && f.properties?.facilityId) {
          onSelectFacility(JSON.parse(f.properties.facilityJson));
        }
      });
      map.on("mouseenter", layerId, () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", layerId, () => (map.getCanvas().style.cursor = ""));
    }

    setDataFromCurrentProps(map);
  }

  // Re-applies all four live sources from the latest props - called after
  // every data change AND after a style swap (satellite <-> vector) wipes
  // custom sources, so a base-layer toggle never loses the pins mid-session.
  function setDataFromCurrentProps(map: MaplibreMap) {
    const meshSrc = map.getSource("mesh-nodes") as GeoJSONSource | undefined;
    meshSrc?.setData({
      type: "FeatureCollection",
      features: nodes.map((n) => {
        const items = stockByNode.get(n.id) ?? [];
        const rows = items
          .map((i) => {
            const label = i.item === "CUSTOM" ? escapeHtml(i.custom_label ?? "Custom") : i.item;
            return `<div style="display:flex;align-items:center;gap:6px;font-size:11px"><span style="width:8px;height:8px;border-radius:50%;background:${STATUS_COLOR[i.status]}"></span><strong>${label}</strong>: ${i.status.toLowerCase()}</div>`;
          })
          .join("");
        const popupHtml = `<strong>${escapeHtml(n.name)}</strong>${n.contact_phone ? `<div style="font-size:11px">${escapeHtml(n.contact_phone)}</div>` : ""}<hr style="margin:4px 0;border-color:#444"/>${rows || '<div style="font-size:11px">No reports yet.</div>'}`;
        return {
          type: "Feature" as const,
          geometry: { type: "Point" as const, coordinates: [n.lng, n.lat] },
          properties: { color: worstColor(items), popupHtml },
        };
      }),
    });

    const facilitiesSrc = map.getSource("facilities") as GeoJSONSource | undefined;
    facilitiesSrc?.setData({
      type: "FeatureCollection",
      features: facilities.map((f) => ({
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: [f.lng, f.lat] },
        properties: { category: f.category, facilityId: f.id, facilityJson: JSON.stringify(f) },
      })),
    });

    const needyNode = nodes.find((n) => (stockByNode.get(n.id) ?? []).some((i) => i.status === "DEPLETED"));
    const routeSrc = map.getSource("needy-route") as GeoJSONSource | undefined;
    routeSrc?.setData({
      type: "FeatureCollection",
      features:
        myPos && needyNode
          ? [{ type: "Feature", geometry: { type: "LineString", coordinates: [[myPos[1], myPos[0]], [needyNode.lng, needyNode.lat]] }, properties: {} }]
          : [],
    });

    const routeLineSrc = map.getSource("route") as GeoJSONSource | undefined;
    routeLineSrc?.setData({
      type: "FeatureCollection",
      features: routeGeometry && routeGeometry.length > 1 ? [{ type: "Feature", geometry: { type: "LineString", coordinates: routeGeometry }, properties: {} }] : [],
    });

    const myLocSrc = map.getSource("my-location") as GeoJSONSource | undefined;
    myLocSrc?.setData({
      type: "FeatureCollection",
      features: myPos ? [{ type: "Feature", geometry: { type: "Point", coordinates: [myPos[1], myPos[0]] }, properties: {} }] : [],
    });
  }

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
    map.on("load", () => {
      setTileErrorCount(0);
      addCustomLayers(map);
    });
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    cachedTileCount().then(setCachedTiles);
  }, []);

  // Base-layer toggle: a full style swap, since satellite is a totally
  // different (raster-only) style - custom sources/layers get wiped and
  // must be re-added once the new style finishes loading.
  const isFirstBaseLayer = useRef(true);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (isFirstBaseLayer.current) {
      isFirstBaseLayer.current = false;
      return;
    }
    map.once("style.load", () => addCustomLayers(map));
    map.setStyle(baseLayer === "satellite" ? SATELLITE_STYLE : STYLE_URL);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseLayer]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (map.isStyleLoaded()) setDataFromCurrentProps(map);
    else map.once("load", () => setDataFromCurrentProps(map));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, stockByNode, facilities, myPos, routeGeometry]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget) return;
    map.flyTo({ center: [flyTarget[1], flyTarget[0]], zoom: 16.5, pitch: 58, duration: 1200 });
  }, [flyTarget]);

  // Cinematic "from the sky" swoop into whatever we know about, once.
  useEffect(() => {
    if (flownOnce) return;
    const map = mapRef.current;
    if (!map) return;
    const target: [number, number] = myPos ? [myPos[1], myPos[0]] : nodes[0] ? [nodes[0].lng, nodes[0].lat] : DEFAULT_CENTER;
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

      <NearbyFacilitiesList nodes={nodes} stockByNode={stockByNode} myPos={myPos} onSelect={onFlyTo} dark />
    </div>
  );
}
