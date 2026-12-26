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
      <p className="mb-2 text-center text-[11px] text-gray-500">
        Turn on location to see every hospital nearby — orange/red pins are mesh nodes reporting
        live stock, blue pins are other hospitals from OpenStreetMap.
      </p>
      <div className="flex-1">
        <MeshMap nodes={nodes} stockByNode={stockByNode} height="100%" />
      </div>
    </div>
  );
}
