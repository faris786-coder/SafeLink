import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { IconClock, IconCourier, IconUsers } from "../components/icons";
import { useCourierSync } from "../hooks/useCourierSync";
import { useNodes } from "../hooks/useStock";
import { getQueuedStockReports, type QueuedStockReport } from "../lib/offlineStockQueue";
import { encodeMeshSms } from "../lib/smsCodec";
import { exportChangesetFile, importChangesetFile, type ExportResult, type SyncResult } from "../lib/sync";
import { timeAgo } from "../lib/time";

interface NodeSmsGroup {
  nodeId: string;
  nodeName: string;
  phone: string | null;
  reports: QueuedStockReport[];
  smsHref: string | null;
}

export function CourierPage() {
  const queryClient = useQueryClient();
  const { pendingAlerts, pendingStock, busy, lastResult, lastSyncAt, justDelivered, syncNow } = useCourierSync();
  const [fileResult, setFileResult] = useState<(SyncResult & { checksum: string }) | null>(null);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nodesQuery = useNodes();
  const [queuedStock, setQueuedStock] = useState<QueuedStockReport[]>([]);
  const [smsGroups, setSmsGroups] = useState<NodeSmsGroup[]>([]);
  const [confirming, setConfirming] = useState(false);

  const totalCarried = pendingAlerts + pendingStock;

  useEffect(() => {
    getQueuedStockReports().then(setQueuedStock);
  }, [pendingStock]);

  useEffect(() => {
    if (!nodesQuery.data) return;
    let cancelled = false;

    async function buildGroups() {
      const byNode = new Map<string, QueuedStockReport[]>();
      // SMS's 140-char format has no room for a custom item's name - only
      // the fixed blood/oxygen/bed types can go out over this channel.
      for (const r of queuedStock.filter((r) => r.item !== "CUSTOM")) {
        byNode.set(r.nodeId, [...(byNode.get(r.nodeId) ?? []), r]);
      }
      const groups: NodeSmsGroup[] = [];
      for (const [nodeId, reports] of byNode) {
        const node = nodesQuery.data?.find((n) => n.id === nodeId);
        let smsHref: string | null = null;
        if (node?.contact_phone) {
          try {
            const body = await encodeMeshSms(
              nodeId,
              reports.map((r) => ({ item: r.item, status: r.status }))
            );
            smsHref = `sms:${node.contact_phone}?body=${encodeURIComponent(body)}`;
          } catch {
            smsHref = null;
          }
        }
        groups.push({ nodeId, nodeName: node?.name ?? "Unknown node", phone: node?.contact_phone ?? null, reports, smsHref });
      }
      if (!cancelled) setSmsGroups(groups);
    }

    buildGroups();
    return () => {
      cancelled = true;
    };
  }, [queuedStock, nodesQuery.data]);

  async function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const result = await importChangesetFile(file);
    setFileResult(result);
    queryClient.invalidateQueries({ queryKey: ["alerts"] });
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function runExport() {
    setExportResult(await exportChangesetFile());
  }

  return (
    <div className="mx-auto max-w-2xl p-4">
      {justDelivered && (
        <div className="mb-4 animate-pulse rounded-xl bg-green-600 p-4 text-center font-bold text-white shadow-md">
          NODE FOUND — PAYLOAD DELIVERED
        </div>
      )}

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-md transition-shadow hover:shadow-lg dark:border-gray-800 dark:bg-gray-900">
        <h2 className="mb-1 flex items-center gap-2 font-serif text-lg font-semibold">
          <IconCourier className="h-5 w-5 text-brand-700 dark:text-brand-400" /> Courier
        </h2>
        <p className="mb-4 text-sm text-gray-500">
          Reports made offline stay on this phone until a node is reached.
        </p>

        <div className="mb-4 grid grid-cols-2 gap-2 rounded-lg bg-gray-50 p-3 text-sm dark:bg-gray-800">
          <div className="flex flex-col gap-0.5">
            <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">
              <IconUsers className="h-3 w-3" /> Pending queue
            </span>
            <span className="font-bold tabular-nums">
              {totalCarried === 0 ? "All synced" : `${totalCarried} payload(s)`}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">
              <IconClock className="h-3 w-3" /> Last sync
            </span>
            <span className="font-bold tabular-nums">{lastSyncAt ? timeAgo(lastSyncAt) : "Never"}</span>
          </div>
          {totalCarried > 0 && (
            <p className="col-span-2 text-xs text-gray-500">
              {pendingAlerts} alert(s), {pendingStock} stock report(s)
            </p>
          )}
        </div>

        <button
          onClick={() => setConfirming(true)}
          disabled={busy}
          className="mb-4 w-full rounded-lg bg-brand-700 p-3 font-bold text-white disabled:opacity-60"
        >
          {busy ? "Checking for a node..." : "EXTRACT ALL DATA"}
        </button>

        {lastResult && (
          <p className="mb-4 rounded-lg bg-brand-50 p-3 text-sm text-brand-900 dark:bg-brand-950 dark:text-brand-200">
            Last delivery: <span className="tabular-nums">{lastResult.created}</span> created,{" "}
            <span className="tabular-nums">{lastResult.updated}</span> updated,{" "}
            <span className="tabular-nums">{lastResult.ignored_stale}</span> already up to date.
          </p>
        )}

        {smsGroups.length > 0 && (
          <>
            <hr className="my-4 border-gray-200 dark:border-gray-800" />
            <p className="mb-2 text-xs font-bold uppercase text-gray-500">
              No WiFi/data at all? Send everything queued for a node in one compressed SMS
            </p>
            <div className="flex flex-col gap-2">
              {smsGroups.map((g) => (
                <div
                  key={g.nodeId}
                  className="flex items-center justify-between rounded-lg border border-gray-200 p-2 text-sm dark:border-gray-800"
                >
                  <div>
                    <p className="font-semibold">{g.nodeName}</p>
                    <p className="text-xs text-gray-500">
                      {g.reports.map((r) => `${r.item}:${r.status.toLowerCase()}`).join(", ")}
                    </p>
                  </div>
                  {g.smsHref ? (
                    <a
                      href={g.smsHref}
                      className="shrink-0 rounded-full bg-gray-800 px-3 py-1 text-xs font-bold text-white dark:bg-gray-700"
                    >
                      📲 SMS
                    </a>
                  ) : (
                    <span className="shrink-0 text-xs text-gray-400">No node phone on file</span>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        <hr className="my-4 border-gray-200 dark:border-gray-800" />

        <p className="mb-2 text-xs text-gray-500">No shared network? Exchange a changeset file instead:</p>
        <button onClick={runExport} className="mb-2 w-full rounded-lg bg-gray-800 p-3 font-bold text-white dark:bg-gray-700">
          📥 Export Changes as File
        </button>
        <label className="block w-full cursor-pointer rounded-lg bg-gray-800 p-3 text-center font-bold text-white dark:bg-gray-700">
          📤 Import Changes from File
          <input ref={fileInputRef} type="file" accept=".json" onChange={handleFileImport} className="hidden" />
        </label>

        {exportResult && (
          <p className="mt-4 font-mono text-xs text-gray-500">
            Exported {exportResult.recordCount} record(s) · checksum {exportResult.checksum}
          </p>
        )}
        {fileResult && (
          <p className="mt-4 text-sm text-gray-600 dark:text-gray-300">
            Imported: {fileResult.created} created, {fileResult.updated} updated.
            <br />
            <span className="font-mono text-xs text-gray-500">checksum {fileResult.checksum}</span>
          </p>
        )}
      </div>

      {confirming && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setConfirming(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-t-2xl border-t border-gray-200 bg-white p-5 shadow-lg dark:border-gray-800 dark:bg-gray-900"
            style={{ animation: "page-in 220ms var(--ease-spring) both" }}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-gray-300 dark:bg-gray-700" />
            <h3 className="mb-2 font-serif text-lg font-semibold">Confirm full extraction</h3>
            <div className="mb-4 flex flex-col gap-2 rounded-lg bg-gray-50 p-3 text-sm dark:bg-gray-800">
              <div className="flex justify-between">
                <span className="text-gray-500">Records</span>
                <span className="font-bold tabular-nums">
                  {pendingAlerts} alert(s), {pendingStock} stock report(s)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Scope</span>
                <span className="font-bold">Everything queued on this device</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Time</span>
                <span className="font-bold tabular-nums">{new Date().toLocaleString()}</span>
              </div>
            </div>
            <p className="mb-4 text-xs text-gray-500">
              This will contact the nearest reachable node automatically and deliver every queued item above.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirming(false)}
                className="flex-1 rounded-lg border border-gray-200 p-3 font-bold text-gray-600 dark:border-gray-800 dark:text-gray-300"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setConfirming(false);
                  syncNow();
                }}
                className="flex-1 rounded-lg bg-brand-700 p-3 font-bold text-white"
              >
                Confirm & Extract
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
