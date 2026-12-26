import { useQueries } from "@tanstack/react-query";
import { useState } from "react";
import { MeshMap } from "../components/MeshMap";
import { api } from "../lib/api";
import { useNodes } from "../hooks/useStock";
import { useSpeak } from "../hooks/useSpeak";
import type { StockItemRead, StockItemType, StockStatus } from "../types";

const BLOOD_TYPES: StockItemType[] = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];
const STALE_MS = 2 * 60 * 60 * 1000;

const SEVERITY: Record<StockStatus, number> = { AVAILABLE: 0, LOW: 1, DEPLETED: 2 };
const DOT_COLOR: Record<StockStatus, string> = {
  AVAILABLE: "bg-green-500",
  LOW: "bg-amber-500",
  DEPLETED: "bg-red-500",
};

function worst(items: StockItemRead[], types: StockItemType[]): StockItemRead | null {
  const matching = items.filter((i) => types.includes(i.item));
  if (matching.length === 0) return null;
  return matching.reduce((a, b) => (SEVERITY[b.status] > SEVERITY[a.status] ? b : a));
}

function StatusDot({ item, label }: { item: StockItemRead | null; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1" title={label}>
      <span className={"h-3 w-3 rounded-full " + (item ? DOT_COLOR[item.status] : "bg-gray-300 dark:bg-gray-700")} />
      <span className="text-[10px] text-gray-500">{label}</span>
    </div>
  );
}

export function MeshStatusPage() {
  const nodesQuery = useNodes();
  const nodes = nodesQuery.data ?? [];
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(false);
  const speak = useSpeak();

  const stockQueries = useQueries({
    queries: nodes.map((n) => ({
      queryKey: ["node-stock", n.id],
      queryFn: async () => (await api.get<StockItemRead[]>(`/nodes/${n.id}/stock`)).data,
    })),
  });

  const meshActive = nodesQuery.isSuccess;
  const now = Date.now();

  const summaries = new Map<
    string,
    { blood: StockItemRead | null; oxygen: StockItemRead | null; beds: StockItemRead | null }
  >();
  nodes.forEach((n, idx) => {
    const items = stockQueries[idx]?.data ?? [];
    summaries.set(n.id, {
      blood: worst(items, BLOOD_TYPES),
      oxygen: worst(items, ["OXYGEN"]),
      beds: worst(items, ["BEDS"]),
    });
  });
  const needyNode = nodes.find((n) => {
    const s = summaries.get(n.id);
    return s?.blood?.status === "DEPLETED" || s?.oxygen?.status === "DEPLETED" || s?.beds?.status === "DEPLETED";
  });

  return (
    <div className="mx-auto max-w-2xl p-4">
      <div
        className={
          "mb-4 flex items-center justify-center gap-3 rounded-xl p-4 text-center font-bold text-white shadow-md " +
          (meshActive ? "bg-green-600" : "bg-red-600")
        }
      >
        <span className="text-2xl">{meshActive ? "🟢" : "🔴"}</span>
        {meshActive ? "MESH ACTIVE" : "NO NODES IN RANGE"}
      </div>

      {meshActive && nodes.length > 0 && (
        <button
          onClick={() => setShowMap((v) => !v)}
          className="mb-3 w-full rounded-lg bg-gray-800 p-2 text-sm font-bold text-white dark:bg-gray-700"
        >
          {showMap ? "Hide Map" : "🗺️ Show Map"}
        </button>
      )}

      {showMap && (
        <MeshMap
          nodes={nodes}
          nodeColor={(id) => {
            const s = summaries.get(id);
            const worstOne = [s?.blood, s?.oxygen, s?.beds].filter(Boolean) as StockItemRead[];
            const status = worstOne.length
              ? worstOne.reduce((a, b) => (SEVERITY[b.status] > SEVERITY[a.status] ? b : a)).status
              : "AVAILABLE";
            return status === "DEPLETED" ? "#dc2626" : status === "LOW" ? "#f59e0b" : "#16a34a";
          }}
          nodeLabel={(id) => {
            const s = summaries.get(id);
            return `Blood: ${s?.blood?.status ?? "no report"}, O₂: ${s?.oxygen?.status ?? "no report"}, Beds: ${
              s?.beds?.status ?? "no report"
            }`;
          }}
          nearestNeedyNodeId={needyNode?.id ?? null}
        />
      )}

      {nodesQuery.isLoading && <p className="text-center text-gray-500">Loading...</p>}
      {meshActive && nodes.length === 0 && (
        <p className="rounded-xl border border-gray-200 bg-white p-4 text-center text-gray-500 shadow-md dark:border-gray-800 dark:bg-gray-900">
          No hospitals/clinics registered yet.
        </p>
      )}

      <div className="flex flex-col gap-3">
        {nodes.map((node, idx) => {
          const items = stockQueries[idx]?.data ?? [];
          const blood = worst(items, BLOOD_TYPES);
          const oxygen = worst(items, ["OXYGEN"]);
          const beds = worst(items, ["BEDS"]);
          const latestUpdate = items.length
            ? Math.max(...items.map((i) => new Date(i.updated_at).getTime()))
            : null;
          const stale = latestUpdate !== null && now - latestUpdate > STALE_MS;
          const isOpen = expanded === node.id;

          return (
            <div
              key={node.id}
              onClick={() => setExpanded(isOpen ? null : node.id)}
              className={
                "cursor-pointer rounded-xl border p-4 shadow-md transition-shadow hover:shadow-lg " +
                (stale
                  ? "border-gray-300 bg-gray-100 dark:border-gray-700 dark:bg-gray-800"
                  : "border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900")
              }
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-bold">{node.name}</p>
                  {stale && (
                    <p className="text-xs font-bold text-amber-700 dark:text-amber-500">
                      STALE, VERIFY BY PHONE
                    </p>
                  )}
                  {node.contact_phone && (
                    <p className="text-xs text-gray-500">{node.contact_phone}</p>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <StatusDot item={blood} label="Blood" />
                  <StatusDot item={oxygen} label="O₂" />
                  <StatusDot item={beds} label="Beds" />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      const phrase = (s: StockItemRead | null, label: string) =>
                        s ? `${label} is ${s.status.toLowerCase()}. ` : `${label}: no report. `;
                      speak(
                        `${node.name}. ${phrase(blood, "Blood")}${phrase(oxygen, "Oxygen")}${phrase(
                          beds,
                          "Beds"
                        )}${stale ? "This information is stale, please verify by phone." : ""}`
                      );
                    }}
                    className="rounded-full bg-gray-100 p-2 text-sm dark:bg-gray-800"
                    aria-label="Read status aloud"
                  >
                    🔊
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-gray-200 pt-3 text-xs dark:border-gray-800 sm:grid-cols-4">
                  {items.length === 0 && <p className="col-span-full text-gray-500">No reports yet.</p>}
                  {items.map((i) => (
                    <div key={i.id} className="flex items-center gap-1.5">
                      <span className={"h-2 w-2 rounded-full " + DOT_COLOR[i.status]} />
                      {i.item}: {i.status.toLowerCase()}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
