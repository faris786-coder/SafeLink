import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { useAuthStore } from "../store/auth";
import { SettingsDrawer } from "./SettingsDrawer";

const ROLE_LABEL: Record<string, string> = {
  admin: "ADMIN",
  clinic: "CLINIC",
  courier: "COURIER",
  viewer: "VIEWER",
};

export function NavBar() {
  const { t } = useTranslation();
  const online = useOnlineStatus();
  const isLocalOperator = useAuthStore((s) => s.isLocalOperator);
  const user = useAuthStore((s) => s.user);
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <header className="border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-3">
        <button
          onClick={() => setSettingsOpen(true)}
          className="rounded-full p-1 text-xl leading-none"
          aria-label="Open settings"
        >
          ☰
        </button>
        <Link
          to="/"
          className="flex items-center gap-2 font-serif text-lg font-semibold text-brand-700 dark:text-brand-400"
        >
          {t("app.title")}
          <span
            className={"h-2 w-2 rounded-full " + (online ? "bg-green-500" : "bg-gray-400")}
            title={online ? "online" : "offline"}
          />
          {isLocalOperator && (
            <span className="rounded-full bg-gray-800 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white dark:bg-gray-700">
              LOCAL
            </span>
          )}
        </Link>
        {user ? (
          <span className="rounded-full border border-gray-200 px-2 py-1 text-[10px] font-bold tracking-wide text-gray-500 dark:border-gray-800">
            {ROLE_LABEL[user.role] ?? user.role}
          </span>
        ) : (
          <div className="w-7" />
        )}
      </div>
      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </header>
  );
}
