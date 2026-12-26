import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePendingQueueCount } from "../hooks/useAlerts";
import { exportChangesetFile, importChangesetFile, runFullSync, type SyncResult } from "../lib/sync";

export function SyncPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: pendingCount } = usePendingQueueCount();
  const [lastResult, setLastResult] = useState<SyncResult | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleSyncNow() {
    setBusy(true);
    try {
      const result = await runFullSync();
      setLastResult(result);
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      queryClient.invalidateQueries({ queryKey: ["offline-queue-count"] });
    } finally {
      setBusy(false);
    }
  }

  async function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const result = await importChangesetFile(file);
      setLastResult(result);
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className="mx-auto max-w-2xl p-4">
      <div className="rounded-xl border-2 border-dashed border-green-600 bg-white p-5 dark:bg-gray-900">
        <h3 className="mb-1 font-bold text-green-700">🔄 {t("sync.title")}</h3>
        <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">{t("sync.description")}</p>

        <p className="mb-3 text-sm font-semibold text-gray-700 dark:text-gray-200">
          {t("sync.pendingCount", { count: pendingCount ?? 0 })}
        </p>

        <button
          onClick={handleSyncNow}
          disabled={busy}
          className="mb-4 w-full rounded-lg bg-green-600 p-3 font-bold text-white disabled:opacity-60"
        >
          {t("sync.syncNow")}
        </button>

        <hr className="my-4 border-gray-200 dark:border-gray-800" />

        <p className="mb-2 text-xs text-gray-500">{t("sync.noSharedNetwork")}</p>
        <button
          onClick={() => exportChangesetFile()}
          className="mb-2 w-full rounded-lg bg-gray-600 p-3 font-bold text-white"
        >
          📥 {t("sync.exportFile")}
        </button>
        <label className="block w-full cursor-pointer rounded-lg bg-gray-500 p-3 text-center font-bold text-white">
          📤 {t("sync.importFile")}
          <input ref={fileInputRef} type="file" accept=".json" onChange={handleFileImport} className="hidden" />
        </label>

        {lastResult && (
          <p className="mt-4 rounded-lg bg-brand-50 p-3 text-sm text-brand-900 dark:bg-brand-950 dark:text-brand-200">
            {t("sync.lastResult", {
              created: lastResult.created,
              updated: lastResult.updated,
              ignored: lastResult.ignored_stale,
            })}
          </p>
        )}
      </div>
    </div>
  );
}
