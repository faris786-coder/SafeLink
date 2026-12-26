import { useQueries } from "@tanstack/react-query";
import { MeshMap } from "../components/MeshMap";
import { api } from "../lib/api";
import { useNodes } from "../hooks/useStock";
import type { StockItemRead } from "../types";

export function MapPage() {
  const nodesQuery = useNodes();
  const nodes = nodesQuery.data ?? [];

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
        Mesh Map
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
      </div>
      <div className="flex-1">
        <MeshMap nodes={nodes} stockByNode={stockByNode} height="100%" />
      </div>
    </div>
  );
}
