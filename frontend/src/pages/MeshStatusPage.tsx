import { useQueries } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ActionableEmptyState } from "../components/ActionableEmptyState";
import { IconAdmin } from "../components/icons";
import { SkeletonCard } from "../components/Skeleton";
import { TelemetryHeader } from "../components/TelemetryHeader";
import { VoiceQuickDial } from "../components/VoiceQuickDial";
import { api } from "../lib/api";
import { getDeviceId } from "../lib/device";
import { useNodes } from "../hooks/useStock";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { useSpeak } from "../hooks/useSpeak";
import { useAuthStore } from "../store/auth";
import type { StockItemRead, StockItemType, StockStatus } from "../types";

const BLOOD_TYPES: StockItemType[] = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];
const STALE_MS = 2 * 60 * 60 * 1000;

const SEVERITY: Record<StockStatus, number> = { HIGH: 0, MEDIUM: 1, LOW: 2, DEPLETED: 3 };
const DOT_COLOR: Record<StockStatus, string> = {
  HIGH: "bg-green-500",
  MEDIUM: "bg-yellow-500",
  LOW: "bg-orange-500",
  DEPLETED: "bg-red-500",
};
const STATUS_WORD: Record<StockStatus, string> = {
  HIGH: "high",
  MEDIUM: "medium",
  LOW: "low",
  DEPLETED: "depleted",
};

function worst(items: StockItemRead[], types: StockItemType[]): StockItemRead | null {
  const matching = items.filter((i) => types.includes(i.item));
  if (matching.length === 0) return null;
  return matching.reduce((a, b) => (SEVERITY[b.status] > SEVERITY[a.status] ? b : a));
}

function StatusDot({ item, label }: { item: StockItemRead | null; label: string }) {
  // Status is color-coded for sighted users, but color alone never carries
  // the actual meaning - a screen reader and a colorblind user both need the
  // real word, not just a label naming which row this is.
  const statusText = item ? STATUS_WORD[item.status] : "no report";
  return (
    <div className="flex flex-col items-center gap-1">
      <span
        role="img"
        aria-label={`${label}: ${statusText}`}
        title={`${label}: ${statusText}`}
        className={"h-3 w-3 rounded-full " + (item ? DOT_COLOR[item.status] : "bg-gray-300 dark:bg-gray-700")}
      />
      <span className="text-[10px] text-gray-500">{label}</span>
    </div>
  );
}

export function MeshStatusPage() {
  const nodesQuery = useNodes();
  const nodes = nodesQuery.data ?? [];
  const [expanded, setExpanded] = useState<string | null>(null);
  const speak = useSpeak();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);

  const stockQueries = useQueries({
    queries: nodes.map((n) => ({
      queryKey: ["node-stock", n.id],
      queryFn: async () => (await api.get<StockItemRead[]>(`/nodes/${n.id}/stock`)).data,
    })),
  });

  const meshActive = nodesQuery.isSuccess && nodes.length > 0;
  const online = useOnlineStatus();
  const now = Date.now();

  const allTimestamps = stockQueries.flatMap((q) => (q.data ?? []).map((i) => new Date(i.updated_at).getTime()));
  const lastSync = allTimestamps.length > 0 ? new Date(Math.max(...allTimestamps)) : null;

  const summaries = new Map<
    string,
    { blood: StockItemRead | null; oxygen: StockItemRead | null; beds: StockItemRead | null }
  >();
  const stockByNode = new Map<string, StockItemRead[]>();
  nodes.forEach((n, idx) => {
    const items = stockQueries[idx]?.data ?? [];
    stockByNode.set(n.id, items);
    summaries.set(n.id, {
      blood: worst(items, BLOOD_TYPES),
      oxygen: worst(items, ["OXYGEN"]),
      beds: worst(items, ["BEDS"]),
    });
  });
  return (
    <div className="mx-auto max-w-2xl p-4">
      <TelemetryHeader
        active={meshActive}
        peerCount={nodes.length}
        online={online}
        localNodeId={getDeviceId().slice(0, 8)}
        lastSync={lastSync}
      />

      {nodes.length > 0 && <VoiceQuickDial nodes={nodes} stockByNode={stockByNode} />}

      {nodesQuery.isLoading && (
        <div className="flex flex-col gap-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}
      {nodesQuery.isSuccess && nodes.length === 0 && (
        <ActionableEmptyState
          icon="🏥"
          title="No hospitals registered yet"
          description={
            user?.role === "admin"
              ? "Register this hospital or clinic as the first mesh node."
              : "Ask an admin to register this hospital or clinic as a mesh node."
          }
          actions={
            user?.role === "admin"
              ? [{ label: "Register a Node", icon: <IconAdmin className="h-4 w-4" />, onClick: () => navigate("/admin") }]
              : []
          }
          demoContent={
            <div className="rounded-xl border border-gray-200 bg-white p-4 text-left shadow-md dark:border-gray-800 dark:bg-gray-900">
              <div className="flex items-center justify-between">
                <p className="font-serif text-base font-semibold">City General Hospital</p>
                <div className="flex items-center gap-3">
                  <StatusDot item={{ status: "HIGH" } as StockItemRead} label="Blood" />
                  <StatusDot item={{ status: "LOW" } as StockItemRead} label="O₂" />
                  <StatusDot item={{ status: "DEPLETED" } as StockItemRead} label="Beds" />
                </div>
              </div>
              <p className="mt-1 text-xs text-gray-500">This is what a real reporting node looks like once registered.</p>
            </div>
          }
        />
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
              role="button"
              tabIndex={0}
              aria-expanded={isOpen}
              onClick={() => setExpanded(isOpen ? null : node.id)}
              onKeyDown={(e) => {
                // Space/Enter toggle like a real button would - this can't
                // just be a <button> since it wraps a nested "read aloud"
                // button, and nested interactive elements are invalid HTML.
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setExpanded(isOpen ? null : node.id);
                }
              }}
              style={{ "--i": idx } as React.CSSProperties}
              className={
                "stagger-item cursor-pointer rounded-xl border p-4 shadow-md transition-shadow hover:shadow-lg " +
                (stale
                  ? "border-gray-300 bg-gray-100 dark:border-gray-700 dark:bg-gray-800"
                  : "border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900")
              }
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-serif text-base font-semibold">{node.name}</p>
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
                      {i.item === "CUSTOM" ? i.custom_label : i.item}: {i.status.toLowerCase()}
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
