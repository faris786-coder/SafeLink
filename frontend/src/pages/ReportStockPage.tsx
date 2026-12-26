import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ActionableEmptyState } from "../components/ActionableEmptyState";
import { IconAdmin } from "../components/icons";
import { useNodes, useNodeStock, useReportStock } from "../hooks/useStock";
import { successFeedback, tapFeedback } from "../lib/haptics";
import { queueStockReport } from "../lib/offlineStockQueue";
import { useAuthStore } from "../store/auth";
import type { StockItemType, StockStatus } from "../types";

const BLOOD_TYPES: StockItemType[] = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];
const OTHER_ITEMS: StockItemType[] = ["OXYGEN", "BEDS"];
const STATUSES: StockStatus[] = ["AVAILABLE", "LOW", "DEPLETED"];

const STATUS_COLOR: Record<StockStatus, string> = {
  AVAILABLE: "bg-green-600 text-white",
  LOW: "bg-amber-500 text-white",
  DEPLETED: "bg-red-600 text-white",
};

export function ReportStockPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const nodesQuery = useNodes();
  const [nodeId, setNodeId] = useState("");
  const currentStock = useNodeStock(nodeId || undefined);
  const [selections, setSelections] = useState<Partial<Record<StockItemType, StockStatus>>>({});
  const [result, setResult] = useState<string | null>(null);
  const reportStock = useReportStock();

  const effectiveNodeId = nodeId || nodesQuery.data?.[0]?.id || "";

  function pick(item: StockItemType, status: StockStatus) {
    tapFeedback();
    setSelections((prev) => ({ ...prev, [item]: status }));
  }

  async function broadcast() {
    if (!effectiveNodeId) return;
    setResult(null);
    const entries = Object.entries(selections) as [StockItemType, StockStatus][];
    let delivered = 0;
    let queued = 0;
    for (const [item, status] of entries) {
      try {
        if (!navigator.onLine) throw new Error("offline");
        await reportStock.mutateAsync({ nodeId: effectiveNodeId, item, status });
        delivered++;
      } catch {
        await queueStockReport({ nodeId: effectiveNodeId, item, status });
        queued++;
      }
    }
    setResult(
      queued === 0
        ? `Broadcast ${delivered} item(s) signed and sent.`
        : `${delivered} sent, ${queued} queued offline — will deliver when a node is reached.`
    );
    successFeedback();
    setSelections({});
  }

  function currentStatus(item: StockItemType): StockStatus | undefined {
    return currentStock.data?.find((i) => i.item === item)?.status;
  }

  const Row = ({ item, label }: { item: StockItemType; label: string }) => (
    <div className="flex items-center justify-between gap-3 border-b border-gray-100 py-2 dark:border-gray-800">
      <span className="w-14 shrink-0 font-bold">{label}</span>
      {/* Segmented pill control - each cell is a real >=48px touch target,
          not a cosmetic small chip, per the field-ergonomics requirement. */}
      <div className="flex flex-1 overflow-hidden rounded-full border border-gray-200 dark:border-gray-700">
        {STATUSES.map((s, idx) => {
          const selected = selections[item] === s;
          const isCurrent = !selections[item] && currentStatus(item) === s;
          return (
            <button
              key={s}
              onClick={() => pick(item, s)}
              className={
                "min-h-[48px] flex-1 text-xs font-bold transition-colors " +
                (idx > 0 ? "border-l border-gray-200 dark:border-gray-700 " : "") +
                (selected
                  ? STATUS_COLOR[s]
                  : isCurrent
                  ? STATUS_COLOR[s] + " opacity-60"
                  : "bg-gray-50 text-gray-500 dark:bg-gray-800")
              }
            >
              {s === "AVAILABLE" ? "OK" : s === "LOW" ? "Low" : "Out"}
            </button>
          );
        })}
      </div>
    </div>
  );

  if (!nodesQuery.isLoading && (nodesQuery.data?.length ?? 0) === 0) {
    return (
      <div className="mx-auto max-w-2xl p-4">
        <ActionableEmptyState
          icon="🏥"
          title="No node registered yet"
          description={
            user?.role === "admin"
              ? "Register this hospital/clinic as a node before you can report stock."
              : "Ask an admin to register this hospital/clinic as a node before you can report stock."
          }
          actions={
            user?.role === "admin"
              ? [{ label: "Register a Node", icon: <IconAdmin className="h-4 w-4" />, onClick: () => navigate("/admin") }]
              : []
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl p-4">
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-md dark:border-gray-800 dark:bg-gray-900">
        <h2 className="mb-3 font-serif text-lg font-semibold">Report Stock</h2>

        {(nodesQuery.data?.length ?? 0) > 1 && (
          <select
            value={effectiveNodeId}
            onChange={(e) => setNodeId(e.target.value)}
            className="mb-3 w-full rounded-lg border border-gray-300 p-2 dark:border-gray-700 dark:bg-gray-800"
          >
            {nodesQuery.data?.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
        )}

        <div className="mb-2 text-xs font-bold uppercase text-gray-500">Blood</div>
        {BLOOD_TYPES.map((item) => (
          <Row key={item} item={item} label={item} />
        ))}

        <div className="mb-2 mt-4 text-xs font-bold uppercase text-gray-500">Other</div>
        {OTHER_ITEMS.map((item) => (
          <Row key={item} item={item} label={item === "OXYGEN" ? "O₂" : "Beds"} />
        ))}

        {result && <p className="mt-3 text-sm font-bold text-green-700 dark:text-green-400">{result}</p>}

        <button
          onClick={broadcast}
          disabled={Object.keys(selections).length === 0 || reportStock.isPending}
          className="mt-4 w-full rounded-lg bg-brand-700 p-3 font-bold text-white disabled:opacity-40"
        >
          {reportStock.isPending ? "Broadcasting..." : "SIGN & BROADCAST"}
        </button>
      </div>
    </div>
  );
}
