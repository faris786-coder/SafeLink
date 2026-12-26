import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useCourierSync } from "../hooks/useCourierSync";
import { useNodes } from "../hooks/useStock";
import { getQueuedStockReports, type QueuedStockReport } from "../lib/offlineStockQueue";
import { exportChangesetFile, importChangesetFile, type SyncResult } from "../lib/sync";

export function CourierPage() {
  const queryClient = useQueryClient();
  const { pendingAlerts, pendingStock, busy, lastResult, justDelivered, syncNow } = useCourierSync();
  const [fileResult, setFileResult] = useState<SyncResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nodesQuery = useNodes();
  const [queuedStock, setQueuedStock] = useState<QueuedStockReport[]>([]);

  const totalCarried = pendingAlerts + pendingStock;

  useEffect(() => {
    getQueuedStockReports().then(setQueuedStock);
  }, [pendingStock]);

  async function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const result = await importChangesetFile(file);
    setFileResult(result);
    queryClient.invalidateQueries({ queryKey: ["alerts"] });
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function smsLinkFor(report: QueuedStockReport): string | null {
    const node = nodesQuery.data?.find((n) => n.id === report.nodeId);
    if (!node?.contact_phone) return null;
    const body = `SL|${report.item}|${report.status}`;
    return `sms:${node.contact_phone}?body=${encodeURIComponent(body)}`;
  }

  return (
    <div className="mx-auto max-w-2xl p-4">
      {justDelivered && (
        <div className="mb-4 animate-pulse rounded-xl bg-green-600 p-4 text-center font-bold text-white shadow-md">
          NODE FOUND — PAYLOAD DELIVERED
        </div>
      )}

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-md transition-shadow hover:shadow-lg dark:border-gray-800 dark:bg-gray-900">
        <h2 className="mb-1 font-serif text-lg font-semibold">🚶 Courier</h2>
        <p className="mb-4 text-sm text-gray-500">
          Reports made offline stay on this phone until a node is reached.
        </p>

        <div className="mb-4 rounded-lg bg-gray-50 p-3 text-sm font-semibold dark:bg-gray-800">
          {totalCarried === 0
            ? "Nothing carried right now — all synced."
            : `Carrying ${totalCarried} payload(s): ${pendingAlerts} alert(s), ${pendingStock} stock report(s).`}
        </div>

        <button
          onClick={syncNow}
          disabled={busy}
          className="mb-4 w-full rounded-lg bg-brand-700 p-3 font-bold text-white disabled:opacity-60"
        >
          {busy ? "Checking for a node..." : "EXTRACT ALL DATA"}
        </button>

        {lastResult && (
          <p className="mb-4 rounded-lg bg-brand-50 p-3 text-sm text-brand-900 dark:bg-brand-950 dark:text-brand-200">
            Last delivery: {lastResult.created} created, {lastResult.updated} updated,{" "}
            {lastResult.ignored_stale} already up to date.
          </p>
        )}

        {queuedStock.length > 0 && (
          <>
            <hr className="my-4 border-gray-200 dark:border-gray-800" />
            <p className="mb-2 text-xs font-bold uppercase text-gray-500">
              No WiFi/data at all? Send a queued report by SMS instead
            </p>
            <div className="flex flex-col gap-2">
              {queuedStock.map((r) => {
                const smsHref = smsLinkFor(r);
                return (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-lg border border-gray-200 p-2 text-sm dark:border-gray-800"
                  >
                    <span>
                      {r.item}: {r.status.toLowerCase()}
                    </span>
                    {smsHref ? (
                      <a
                        href={smsHref}
                        className="rounded-full bg-gray-800 px-3 py-1 text-xs font-bold text-white dark:bg-gray-700"
                      >
                        📲 SMS
                      </a>
                    ) : (
                      <span className="text-xs text-gray-400">No node phone on file</span>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        <hr className="my-4 border-gray-200 dark:border-gray-800" />

        <p className="mb-2 text-xs text-gray-500">No shared network? Exchange a changeset file instead:</p>
        <button
          onClick={() => exportChangesetFile()}
          className="mb-2 w-full rounded-lg bg-gray-600 p-3 font-bold text-white"
        >
          📥 Export Changes as File
        </button>
        <label className="block w-full cursor-pointer rounded-lg bg-gray-500 p-3 text-center font-bold text-white">
          📤 Import Changes from File
          <input ref={fileInputRef} type="file" accept=".json" onChange={handleFileImport} className="hidden" />
        </label>

        {fileResult && (
          <p className="mt-4 text-sm text-gray-600 dark:text-gray-300">
            Imported: {fileResult.created} created, {fileResult.updated} updated.
          </p>
        )}
      </div>
    </div>
  );
}
