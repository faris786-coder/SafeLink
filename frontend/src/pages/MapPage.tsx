import { useQueries } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { CategoryFilterChips } from "../components/CategoryFilterChips";
import { FacilityDetailSheet } from "../components/FacilityDetailSheet";
import { FacilityListView } from "../components/FacilityListView";
import { HealthSearchBar } from "../components/HealthSearchBar";
import { MeshMap } from "../components/MeshMap";
import { NearestXRow } from "../components/NearestXRow";
import { api } from "../lib/api";
import { getBaseLayer, setBaseLayer, type BaseLayer } from "../lib/baseLayer";
import { getEffectiveTier } from "../lib/deviceTier";
import { haversineKm } from "../lib/geo";
import { matchesQuery } from "../lib/healthSearch";
import {
  CATEGORY_LABEL,
  fetchNearbyFacilities,
  type FacilityCategory,
  type HealthFacility,
} from "../lib/healthFacilities";
import { useMyLocation } from "../hooks/useMyLocation";
import { useNodes } from "../hooks/useStock";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { getMapMode, resolveEffectiveIs3D, setMapMode, type MapMode } from "../lib/mapMode";
import { fetchDrivingRoute, type RouteResult } from "../lib/osrm";
import type { StockItemRead } from "../types";

// MapLibre GL is a large dependency (vector-tile GPU rendering) - only
// loaded when 3D mode is actually in effect, so offline/2D users and
// low-end devices never pay for it.
const MeshMap3D = lazy(() => import("../components/MeshMap3D").then((m) => ({ default: m.MeshMap3D })));

const ALL_CATEGORIES = Object.keys(CATEGORY_LABEL) as FacilityCategory[];
const MODE_OPTIONS: { value: MapMode; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "2d", label: "2D" },
  { value: "3d", label: "3D" },
];
const DEFAULT_CENTER: [number, number] = [31.5497, 74.3436];

export function MapPage() {
  const nodesQuery = useNodes();
  const nodes = nodesQuery.data ?? [];
  const online = useOnlineStatus();
  const deviceTierIsHigh = getEffectiveTier() === "high";
  const [mode, setMode] = useState<MapMode>(getMapMode());
  const use3D = resolveEffectiveIs3D(mode, online, deviceTierIsHigh);

  const { position: myPos, error: locationError, loading: locating, request: requestLocation } = useMyLocation();

  const [facilities, setFacilities] = useState<HealthFacility[]>([]);
  const [facilitiesError, setFacilitiesError] = useState(false);
  const nodePoints: [number, number][] = nodes.map((n): [number, number] => [n.lat, n.lng]);
  const fetchCenter: [number, number] = myPos ?? nodePoints[0] ?? DEFAULT_CENTER;

  useEffect(() => {
    // Guards two things: an in-flight request landing after a newer one (a
    // slow response overwriting fresher data), and a transient failure
    // silently wiping out facilities that were already showing correctly.
    let cancelled = false;
    fetchNearbyFacilities(fetchCenter[0], fetchCenter[1])
      .then((result) => {
        if (cancelled) return;
        setFacilities(result);
        setFacilitiesError(false);
      })
      .catch(() => {
        if (cancelled) return;
        setFacilitiesError(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchCenter[0], fetchCenter[1]]);

  const [selectedCategories, setSelectedCategories] = useState<Set<FacilityCategory>>(new Set(ALL_CATEGORIES));
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [baseLayer, setBaseLayerState] = useState<BaseLayer>(getBaseLayer());
  const [selectedFacility, setSelectedFacility] = useState<HealthFacility | null>(null);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeFailed, setRouteFailed] = useState(false);
  const [flyTarget, setFlyTarget] = useState<[number, number] | null>(null);

  const filteredFacilities = useMemo(
    () => facilities.filter((f) => selectedCategories.has(f.category) && matchesQuery(f, query)),
    [facilities, selectedCategories, query]
  );

  function toggleCategory(cat: FacilityCategory) {
    setSelectedCategories((prev) => {
      if (prev.size === ALL_CATEGORIES.length) return new Set([cat]);
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next.size === 0 ? new Set(ALL_CATEGORIES) : next;
    });
  }

  function selectFacility(facility: HealthFacility) {
    setSelectedFacility(facility);
    setRoute(null);
    setRouteFailed(false);
    setFlyTarget([facility.lat, facility.lng]);
  }

  async function showRoute() {
    if (!myPos || !selectedFacility) return;
    setRouteLoading(true);
    setRouteFailed(false);
    try {
      const result = await fetchDrivingRoute(myPos[0], myPos[1], selectedFacility.lat, selectedFacility.lng);
      setRoute(result);
      if (!result) setRouteFailed(true);
    } finally {
      setRouteLoading(false);
    }
  }

  function changeMode(next: MapMode) {
    setMapMode(next);
    setMode(next);
  }

  function changeBaseLayer(next: BaseLayer) {
    setBaseLayer(next);
    setBaseLayerState(next);
  }

  const stockQueries = useQueries({
    queries: nodes.map((n) => ({
      queryKey: ["node-stock", n.id],
      queryFn: async () => (await api.get<StockItemRead[]>(`/nodes/${n.id}/stock`)).data,
    })),
  });
  // A brand-new Map every render (even ones that have nothing to do with
  // stock, like a keystroke in the search bar) forces MeshMap3D to rebuild
  // every GeoJSON source and re-fly to data on every unrelated render - key
  // the memo on each query's dataUpdatedAt so it only changes when the
  // actual stock data does.
  const stockDataKey = stockQueries.map((q) => `${q.dataUpdatedAt ?? 0}`).join(",");
  const stockByNode = useMemo(() => {
    const map = new Map<string, StockItemRead[]>();
    nodes.forEach((n, idx) => map.set(n.id, stockQueries[idx]?.data ?? []));
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, stockDataKey]);

  const distanceToSelected =
    selectedFacility && myPos ? haversineKm(myPos[0], myPos[1], selectedFacility.lat, selectedFacility.lng) : null;

  return (
    <div className="flex min-h-[calc(100vh-7.5rem)] flex-col bg-black">
      <div className="flex flex-col gap-2 bg-black px-2 pb-2 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide text-brand-400">
            Healthcare Map {use3D && viewMode === "map" && <span className="text-gray-500">· 3D</span>}
          </h2>
          <div className="flex overflow-hidden rounded-full border border-white/10">
            <button
              onClick={() => setViewMode("map")}
              className={"min-h-[32px] min-w-[52px] px-2 text-[11px] font-bold " + (viewMode === "map" ? "bg-brand-700 text-white" : "bg-white/5 text-gray-400")}
            >
              Map
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={"min-h-[32px] min-w-[52px] px-2 text-[11px] font-bold " + (viewMode === "list" ? "bg-brand-700 text-white" : "bg-white/5 text-gray-400")}
            >
              List
            </button>
          </div>
        </div>

        <HealthSearchBar value={query} onChange={setQuery} />
        {facilitiesError && (
          <p role="alert" className="px-2 text-xs font-semibold text-amber-400">
            Couldn't refresh nearby facilities — showing the last known list.
          </p>
        )}
        <CategoryFilterChips
          selected={selectedCategories}
          onToggle={toggleCategory}
          onReset={() => setSelectedCategories(new Set(ALL_CATEGORIES))}
        />
        <NearestXRow facilities={filteredFacilities} myPos={myPos} onSelect={selectFacility} />

        {viewMode === "map" && (
          <div className="flex items-center justify-between px-1">
            <div className="flex overflow-hidden rounded-full border border-white/10">
              {MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => changeMode(opt.value)}
                  className={"min-h-[32px] min-w-[44px] px-2 text-[11px] font-bold " + (mode === opt.value ? "bg-brand-700 text-white" : "bg-white/5 text-gray-400")}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="flex overflow-hidden rounded-full border border-white/10">
              <button
                onClick={() => changeBaseLayer("street")}
                className={"min-h-[32px] min-w-[52px] px-2 text-[11px] font-bold " + (baseLayer === "street" ? "bg-brand-700 text-white" : "bg-white/5 text-gray-400")}
              >
                Street
              </button>
              <button
                onClick={() => changeBaseLayer("satellite")}
                className={"min-h-[32px] min-w-[64px] px-2 text-[11px] font-bold " + (baseLayer === "satellite" ? "bg-brand-700 text-white" : "bg-white/5 text-gray-400")}
              >
                Satellite
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="relative flex-1">
        {viewMode === "list" ? (
          <FacilityListView facilities={filteredFacilities} myPos={myPos} onSelect={selectFacility} />
        ) : use3D ? (
          <Suspense
            fallback={<div className="absolute inset-0 flex items-center justify-center text-xs text-gray-500">Loading 3D map engine...</div>}
          >
            <MeshMap3D
              nodes={nodes}
              stockByNode={stockByNode}
              facilities={filteredFacilities}
              myPos={myPos}
              locationError={locationError}
              locating={locating}
              requestLocation={requestLocation}
              baseLayer={baseLayer}
              routeGeometry={route?.geometry ?? null}
              onSelectFacility={selectFacility}
              flyTarget={flyTarget}
              onFlyTo={(lat, lng) => setFlyTarget([lat, lng])}
            />
          </Suspense>
        ) : (
          <MeshMap
            nodes={nodes}
            stockByNode={stockByNode}
            facilities={filteredFacilities}
            myPos={myPos}
            locationError={locationError}
            locating={locating}
            requestLocation={requestLocation}
            baseLayer={baseLayer}
            routeGeometry={route?.geometry ?? null}
            onSelectFacility={selectFacility}
            flyTarget={flyTarget}
            onFlyTo={(lat, lng) => setFlyTarget([lat, lng])}
          />
        )}
      </div>

      {selectedFacility && (
        <FacilityDetailSheet
          facility={selectedFacility}
          distanceKm={distanceToSelected}
          onClose={() => {
            setSelectedFacility(null);
            setRoute(null);
            setRouteFailed(false);
          }}
          onShowRoute={showRoute}
          routeLoading={routeLoading}
          routeFailed={routeFailed}
          route={route ? { distanceKm: route.distanceKm, durationMin: route.durationMin } : null}
        />
      )}
    </div>
  );
}
