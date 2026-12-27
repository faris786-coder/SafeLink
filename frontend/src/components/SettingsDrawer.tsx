import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { useDialogA11y } from "../hooks/useDialogA11y";
import { useTheme, type ThemeMode } from "../hooks/useTheme";
import { tapFeedback } from "../lib/haptics";
import { useAuthStore } from "../store/auth";

const THEME_OPTIONS: { mode: ThemeMode; label: string; icon: string }[] = [
  { mode: "light", label: "Light", icon: "☀️" },
  { mode: "dark", label: "Dark", icon: "🌙" },
  { mode: "system", label: "System", icon: "⚙️" },
];

interface Props {
  open: boolean;
  onClose: () => void;
}

export function SettingsDrawer({ open, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const { mode, setMode } = useTheme();
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const dialogRef = useDialogA11y(open, onClose);

  return (
    <>
      <div
        onClick={onClose}
        className={
          "fixed inset-0 z-40 bg-black/30 transition-opacity duration-200 " +
          (open ? "opacity-100" : "pointer-events-none opacity-0")
        }
      />
      <aside
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        aria-hidden={!open}
        tabIndex={-1}
        inert={!open}
        className={
          "fixed inset-y-0 left-0 z-50 flex w-72 flex-col gap-6 overflow-y-auto bg-white p-5 shadow-lg transition-transform duration-300 dark:bg-gray-900 " +
          (open ? "translate-x-0" : "-translate-x-full")
        }
        style={{ transitionTimingFunction: "var(--ease-spring)" }}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold">Settings</h2>
          <button onClick={onClose} className="rounded-full p-1 text-xl text-gray-500" aria-label="Close">
            ✕
          </button>
        </div>

        {user && (
          <div className="rounded-xl border border-gray-200 p-3 text-sm dark:border-gray-800">
            <p className="font-semibold">{user.email}</p>
            <p className="text-xs uppercase tracking-wide text-gray-500">{user.role}</p>
          </div>
        )}

        <div>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500">Theme</h3>
          <div className="flex gap-2">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.mode}
                onClick={() => {
                  tapFeedback();
                  setMode(opt.mode);
                }}
                className={
                  "flex flex-1 flex-col items-center gap-1 rounded-lg border p-2 text-xs font-semibold " +
                  (mode === opt.mode
                    ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-400"
                    : "border-gray-200 text-gray-500 dark:border-gray-800")
                }
              >
                <span className="text-lg">{opt.icon}</span>
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500">Language</h3>
          <div className="flex gap-2">
            <button
              onClick={() => i18n.changeLanguage("en")}
              className={
                "flex-1 rounded-lg border p-2 text-sm font-semibold " +
                (i18n.language === "en"
                  ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-400"
                  : "border-gray-200 text-gray-500 dark:border-gray-800")
              }
            >
              English
            </button>
            <button
              onClick={() => i18n.changeLanguage("ur")}
              className={
                "flex-1 rounded-lg border p-2 text-sm font-semibold " +
                (i18n.language === "ur"
                  ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-400"
                  : "border-gray-200 text-gray-500 dark:border-gray-800")
              }
            >
              اردو
            </button>
          </div>
        </div>

        {user && (
          <Link
            to="/settings"
            onClick={onClose}
            className="rounded-lg border border-gray-200 p-3 text-sm font-semibold dark:border-gray-800"
          >
            ⚙️ All Settings
          </Link>
        )}

        {user?.role === "admin" && (
          <Link
            to="/admin"
            onClick={onClose}
            className="rounded-lg border border-gray-200 p-3 text-sm font-semibold dark:border-gray-800"
          >
            🛡️ Admin / Audit
          </Link>
        )}

        <div className="mt-auto">
          {user ? (
            <button
              onClick={() => {
                logout();
                onClose();
                navigate("/login");
              }}
              className="w-full rounded-lg border border-red-200 p-3 text-sm font-bold text-red-600 dark:border-red-900"
            >
              {t("nav.logout")}
            </button>
          ) : (
            <Link
              to="/login"
              onClick={onClose}
              className="block w-full rounded-lg bg-brand-700 p-3 text-center text-sm font-bold text-white"
            >
              {t("nav.login")}
            </Link>
          )}
          <p className="mt-4 text-center text-[11px] text-gray-400">SafeLink v2.0</p>
        </div>
      </aside>
    </>
  );
}
