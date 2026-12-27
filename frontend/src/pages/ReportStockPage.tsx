import { useMemo, useState } from "react";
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
const STATUSES: StockStatus[] = ["HIGH", "MEDIUM", "LOW", "DEPLETED"];

const STATUS_COLOR: Record<StockStatus, string> = {
  HIGH: "bg-green-600 text-white",
  MEDIUM: "bg-yellow-500 text-white",
  LOW: "bg-orange-500 text-white",
  DEPLETED: "bg-red-600 text-white",
};

const STATUS_LABEL: Record<StockStatus, string> = {
  HIGH: "Hi",
  MEDIUM: "Med",
  LOW: "Low",
  DEPLETED: "Out",
};

/** A selection key is the item for the 10 fixed types, or `CUSTOM:<label>`
 *  for a custom item - since multiple custom items share item === "CUSTOM"
 *  but are distinguished by their label, a plain item-keyed map can't tell
 *  them apart. */
function selectionKey(item: StockItemType, customLabel?: string): string {
  return item === "CUSTOM" ? `CUSTOM:${customLabel ?? ""}` : item;
}

export function ReportStockPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const nodesQuery = useNodes();
  const [nodeId, setNodeId] = useState("");
  const currentStock = useNodeStock(nodeId || undefined);
  const [selections, setSelections] = useState<Record<string, StockStatus>>({});
  const [result, setResult] = useState<string | null>(null);
  const [newCustomLabels, setNewCustomLabels] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState("");
  const reportStock = useReportStock();

  const effectiveNodeId = nodeId || nodesQuery.data?.[0]?.id || "";

  const existingCustomLabels = useMemo(
    () =>
      (currentStock.data ?? [])
        .filter((i) => i.item === "CUSTOM" && i.custom_label)
        .map((i) => i.custom_label as string),
    [currentStock.data]
  );
  // Known labels (already reported) plus any just added locally and not yet
  // broadcast, de-duplicated so re-adding an existing one doesn't double it.
  const customLabels = useMemo(
    () => [...existingCustomLabels, ...newCustomLabels.filter((l) => !existingCustomLabels.includes(l))],
    [existingCustomLabels, newCustomLabels]
  );

  function pick(item: StockItemType, status: StockStatus, customLabel?: string) {
    tapFeedback();
    setSelections((prev) => ({ ...prev, [selectionKey(item, customLabel)]: status }));
  }

  function addCustomItem() {
    const label = customInput.trim();
    if (!label || customLabels.includes(label)) return;
    tapFeedback();
    setNewCustomLabels((prev) => [...prev, label]);
    setCustomInput("");
  }

  async function broadcast() {
    if (!effectiveNodeId) return;
    setResult(null);
    const entries = Object.entries(selections);
    let delivered = 0;
    let queued = 0;
    const broadcastLabels = new Set<string>();
    for (const [key, status] of entries) {
      const isCustom = key.startsWith("CUSTOM:");
      const item: StockItemType = isCustom ? "CUSTOM" : (key as StockItemType);
      const customLabel = isCustom ? key.slice("CUSTOM:".length) : undefined;
      if (customLabel) broadcastLabels.add(customLabel);
      try {
        if (!navigator.onLine) throw new Error("offline");
        await reportStock.mutateAsync({ nodeId: effectiveNodeId, item, status, customLabel });
        delivered++;
      } catch {
        await queueStockReport({ nodeId: effectiveNodeId, item, status, customLabel });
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
    // Only drop custom items that were actually broadcast just now - one
    // added but never given a status (so never sent) must stay on screen,
    // not silently vanish.
    setNewCustomLabels((prev) => prev.filter((l) => !broadcastLabels.has(l)));
  }

  function currentStatus(item: StockItemType, customLabel?: string): StockStatus | undefined {
    return currentStock.data?.find(
      (i) => i.item === item && (i.custom_label ?? undefined) === customLabel
    )?.status;
  }

  const Row = ({ item, label, customLabel }: { item: StockItemType; label: string; customLabel?: string }) => {
    const key = selectionKey(item, customLabel);
    return (
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 py-2 dark:border-gray-800">
        <span className="min-w-14 shrink-0 truncate font-bold" title={label}>
          {label}
        </span>
        {/* Segmented pill control - each cell is a real >=48px touch target,
            not a cosmetic small chip, per the field-ergonomics requirement. */}
        <div className="flex flex-1 overflow-hidden rounded-full border border-gray-200 dark:border-gray-700">
          {STATUSES.map((s, idx) => {
            const selected = selections[key] === s;
            const isCurrent = !selections[key] && currentStatus(item, customLabel) === s;
            return (
              <button
                key={s}
                onClick={() => pick(item, s, customLabel)}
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
                {STATUS_LABEL[s]}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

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

        <div className="mb-2 mt-4 text-xs font-bold uppercase text-gray-500">Custom Items</div>
        {customLabels.map((label) => (
          <Row key={label} item="CUSTOM" label={label} customLabel={label} />
        ))}
        <div className="mt-2 flex gap-2">
          <input
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addCustomItem()}
            placeholder="e.g. Ventilators, N95 Masks, IV Fluids"
            maxLength={100}
            className="min-h-[44px] flex-1 rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          <button
            onClick={addCustomItem}
            disabled={!customInput.trim()}
            className="min-h-[44px] rounded-lg border border-gray-300 px-4 text-sm font-bold disabled:opacity-40 dark:border-gray-700"
          >
            + Add
          </button>
        </div>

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
