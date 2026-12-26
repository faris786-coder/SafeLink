import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useCreateAlert } from "../hooks/useAlerts";
import type { AlertStatus } from "../types";

export function NewAlertPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const createAlert = useCreateAlert();
  const [location, setLocation] = useState("");
  const [resource, setResource] = useState("");
  const [status, setStatus] = useState<AlertStatus>("AVAILABLE");
  const [description, setDescription] = useState("");
  const [queuedNotice, setQueuedNotice] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const result = await createAlert.mutateAsync({ location, resource, status, description });
    if (result.queued) {
      setQueuedNotice(true);
      setTimeout(() => navigate("/"), 1800);
    } else {
      navigate("/");
    }
  }

  return (
    <div className="mx-auto max-w-2xl p-4">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-5 shadow-md transition-shadow hover:shadow-lg dark:border-gray-800 dark:bg-gray-900"
      >
        <label className="text-sm font-bold text-gray-600 dark:text-gray-300">
          📍 {t("alert.location")}
        </label>
        <input
          required
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="rounded-lg border-2 border-gray-300 p-3 dark:border-gray-700 dark:bg-gray-800"
        />

        <label className="text-sm font-bold text-gray-600 dark:text-gray-300">
          💉 {t("alert.resource")}
        </label>
        <input
          required
          value={resource}
          onChange={(e) => setResource(e.target.value)}
          className="rounded-lg border-2 border-gray-300 p-3 dark:border-gray-700 dark:bg-gray-800"
        />

        <label className="text-sm font-bold text-gray-600 dark:text-gray-300">
          📊 {t("alert.status")}
        </label>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as AlertStatus)}
          className="rounded-lg border-2 border-gray-300 p-3 dark:border-gray-700 dark:bg-gray-800"
        >
          <option value="AVAILABLE">🟢 {t("feed.statusAvailable")}</option>
          <option value="DEPLETED">🔴 {t("feed.statusDepleted")}</option>
        </select>

        <label className="text-sm font-bold text-gray-600 dark:text-gray-300">
          {t("alert.description")}
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="rounded-lg border-2 border-gray-300 p-3 dark:border-gray-700 dark:bg-gray-800"
        />

        {queuedNotice && (
          <p className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800">
            {t("alert.offlineQueued")}
          </p>
        )}

        <button type="submit" className="rounded-lg bg-brand-700 p-3 font-bold text-white">
          📢 {t("alert.broadcast")}
        </button>
      </form>
    </div>
  );
}
