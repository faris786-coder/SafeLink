import { useQueries } from "@tanstack/react-query";
import { lazy, Suspense, useState } from "react";
import { MeshMap } from "../components/MeshMap";
import { api } from "../lib/api";

// MapLibre GL is a large dependency (vector-tile GPU rendering) - only
// loaded when 3D mode is actually in effect, so offline/2D users and
// low-end devices never pay for it.
const MeshMap3D = lazy(() => import("../components/MeshMap3D").then((m) => ({ default: m.MeshMap3D })));
import { getEffectiveTier } from "../lib/deviceTier";
import { getMapMode, resolveEffectiveIs3D, setMapMode, type MapMode } from "../lib/mapMode";
import { useNodes } from "../hooks/useStock";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import type { StockItemRead } from "../types";

const MODE_OPTIONS: { value: MapMode; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "2d", label: "2D" },
  { value: "3d", label: "3D" },
];

export function MapPage() {
  const nodesQuery = useNodes();
  const nodes = nodesQuery.data ?? [];
  const online = useOnlineStatus();
  const deviceTierIsHigh = getEffectiveTier() === "high";
  const [mode, setMode] = useState<MapMode>(getMapMode());

  const use3D = resolveEffectiveIs3D(mode, online, deviceTierIsHigh);

  function changeMode(next: MapMode) {
    setMapMode(next);
    setMode(next);
  }

  const stockQueries = useQueries({
    queries: nodes.map((n) => ({
      queryKey: ["node-stock", n.id],
      queryFn: async () => (await api.get<StockItemRead[]>(`/nodes/${n.id}/stock`)).data,
    })),
  });

  const stockByNode = new Map<string, StockItemRead[]>();
  nodes.forEach((n, idx) => stockByNode.set(n.id, stockQueries[idx]?.data ?? []));

  return (
    <div className="flex min-h-[calc(100vh-7.5rem)] flex-col bg-black p-3">
      <h2 className="text-center text-sm font-bold uppercase tracking-wide text-brand-400">
        Mesh Map {use3D && <span className="text-gray-500">· 3D</span>}
      </h2>

      <div className="mb-2 flex items-center justify-center">
        <div className="flex overflow-hidden rounded-full border border-white/10">
          {MODE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => changeMode(opt.value)}
              className={
                "min-h-[36px] min-w-[52px] px-2 text-[11px] font-bold transition-colors " +
                (mode === opt.value ? "bg-brand-700 text-white" : "bg-white/5 text-gray-400")
              }
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5">
        <span className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-gray-300">
          <span className="h-2 w-2 rounded-full bg-[#fb923c]" /> You
        </span>
        <span className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-gray-300">
          <span className="h-2 w-2 rounded-full bg-[#22c55e]" /> Mesh node (live)
        </span>
        <span className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-gray-300">
          <span className="h-2 w-2 rounded-full bg-[#1e3a8a]" /> OSM hospital
        </span>
        {mode === "auto" && (
          <span className="rounded-full bg-white/5 px-2.5 py-1 text-[10px] text-gray-500">
            {!online ? "Offline - 2D for speed" : use3D ? "Online + capable - 3D" : "Battery Saver - 2D"}
          </span>
        )}
      </div>

      <div className="relative flex-1">
        {use3D ? (
          <Suspense
            fallback={
              <div className="absolute inset-0 flex items-center justify-center text-xs text-gray-500">
                Loading 3D map engine...
              </div>
            }
          >
            <MeshMap3D nodes={nodes} stockByNode={stockByNode} />
          </Suspense>
        ) : (
          <MeshMap nodes={nodes} stockByNode={stockByNode} height="100%" />
        )}
      </div>
    </div>
  );
}
