import { useTranslation } from "react-i18next";
import type { AlertStatus } from "../types";

export function StatusBadge({ status }: { status: AlertStatus }) {
  const { t } = useTranslation();
  const isAvailable = status === "AVAILABLE";
  return (
    <span
      className={
        "inline-block rounded-md px-2 py-1 text-xs font-bold uppercase tracking-wide " +
        (isAvailable ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800")
      }
    >
      {isAvailable ? t("feed.statusAvailable") : t("feed.statusDepleted")}
    </span>
  );
}
