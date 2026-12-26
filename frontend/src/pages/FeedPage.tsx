import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCard } from "../components/AlertCard";
import { VerifyBanner } from "../components/VerifyBanner";
import { useAlerts, useDeleteAlert } from "../hooks/useAlerts";
import { useRealtimeAlerts } from "../hooks/useRealtime";
import type { AlertStatus } from "../types";

export function FeedPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<AlertStatus | "">("");
  const { data: alerts, isLoading } = useAlerts(search, status);
  const deleteAlert = useDeleteAlert();
  useRealtimeAlerts();

  return (
    <div className="mx-auto max-w-2xl p-4">
      <VerifyBanner />
      <div className="mb-4 rounded-xl border border-gray-200 bg-white p-4 shadow-md transition-shadow hover:shadow-lg dark:border-gray-800 dark:bg-gray-900">
        <h2 className="mb-3 border-b border-gray-200 pb-2 text-lg font-bold dark:border-gray-800">
          {t("feed.title")}
        </h2>
        <input
          type="text"
          placeholder={t("feed.search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="mb-2 w-full rounded-lg border-2 border-brand-700 p-3"
        />
        <div className="flex gap-2 text-xs">
          {(["", "AVAILABLE", "DEPLETED"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={
                "rounded-full px-3 py-1 " +
                (status === s ? "bg-brand-700 text-white" : "bg-gray-100 text-gray-600")
              }
            >
              {s === "" ? "All" : s === "AVAILABLE" ? t("feed.statusAvailable") : t("feed.statusDepleted")}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-md transition-shadow hover:shadow-lg dark:border-gray-800 dark:bg-gray-900">
        {isLoading && <p className="text-center text-gray-500">{t("common.loading")}</p>}
        {!isLoading && alerts?.length === 0 && (
          <p className="text-center text-gray-500">{t("feed.empty")}</p>
        )}
        {alerts?.map((alert) => (
          <AlertCard key={alert.id} alert={alert} onDelete={(id) => deleteAlert.mutate(id)} />
        ))}
      </div>
    </div>
  );
}
