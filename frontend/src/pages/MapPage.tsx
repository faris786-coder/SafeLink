import { useQueries } from "@tanstack/react-query";
import { lazy, Suspense, useState } from "react";
import { MeshMap } from "../components/MeshMap";
import { api } from "../lib/api";

// MapLibre GL is a large dependency (vector-tile GPU rendering) - only
// devices on the "High" tier ever need it, so it's code-split out of the
// main bundle entirely rather than shipped to every low-end/legacy device.
const MeshMap3D = lazy(() => import("../components/MeshMap3D").then((m) => ({ default: m.MeshMap3D })));
import { getEffectiveTier, getPerformanceModeOverride } from "../lib/deviceTier";
import { useNodes } from "../hooks/useStock";
import type { StockItemRead } from "../types";

export function MapPage() {
  const nodesQuery = useNodes();
  const nodes = nodesQuery.data ?? [];
  // Re-checked once per mount rather than live-subscribed - Settings changes
  // this via a page navigation anyway, not a live toggle mid-session.
  const [use3D] = useState(() => getEffectiveTier() === "high");
  const perfOverride = getPerformanceModeOverride();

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
        {perfOverride === "auto" && (
          <span className="rounded-full bg-white/5 px-2.5 py-1 text-[10px] text-gray-500">
            {use3D ? "High performance detected" : "Battery Saver (2D) - low-power device detected"}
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
