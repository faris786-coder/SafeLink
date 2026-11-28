import { useTranslation } from "react-i18next";
import { useAuthStore } from "../store/auth";
import type { Alert } from "../types";
import { StatusBadge } from "./StatusBadge";

interface Props {
  alert: Alert;
  onDelete?: (id: string) => void;
}

export function AlertCard({ alert, onDelete }: Props) {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  const time = new Date(alert.updated_at).toLocaleString();

  return (
    <div className="flex items-start justify-between gap-3 border-b border-gray-100 py-3 last:border-none dark:border-gray-800">
      <div className="min-w-0 flex-grow">
        <div className="mb-1 flex items-center justify-between gap-2">
          <p className="truncate font-bold text-gray-800 dark:text-gray-100">{alert.resource}</p>
          <StatusBadge status={alert.status} />
        </div>
        <p className="text-sm text-gray-600 dark:text-gray-300">{alert.location}</p>
        {alert.description && (
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{alert.description}</p>
        )}
        <span className="text-xs text-gray-400">{t("feed.loggedAt", { time })}</span>
      </div>
      {role === "admin" && onDelete && (
        <button
          onClick={() => onDelete(alert.id)}
          title={t("feed.delete")}
          className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md border border-red-200 bg-red-50 font-bold text-red-600 hover:bg-red-100"
        >
          ✕
        </button>
      )}
    </div>
  );
}
