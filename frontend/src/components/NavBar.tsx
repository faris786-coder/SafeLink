import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { useAuthStore } from "../store/auth";

export function NavBar() {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const online = useOnlineStatus();

  return (
    <header className="border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold text-blue-700 dark:text-blue-400">
          📍 {t("app.title")}
          <span
            className={
              "h-2 w-2 rounded-full " + (online ? "bg-green-500" : "bg-gray-400")
            }
            title={online ? "online" : "offline"}
          />
        </Link>
        <nav className="flex items-center gap-3 text-sm">
          <Link to="/">{t("nav.feed")}</Link>
          {user && <Link to="/new">{t("nav.newAlert")}</Link>}
          {user && <Link to="/sync">{t("nav.sync")}</Link>}
          {user?.role === "admin" && <Link to="/admin">{t("nav.admin")}</Link>}
          <select
            value={i18n.language}
            onChange={(e) => i18n.changeLanguage(e.target.value)}
            className="rounded border border-gray-300 bg-white px-1 py-0.5 text-xs dark:bg-gray-800"
          >
            <option value="en">EN</option>
            <option value="ur">اردو</option>
          </select>
          {user ? (
            <button
              onClick={() => {
                logout();
                navigate("/login");
              }}
              className="text-gray-500 hover:text-gray-800"
            >
              {t("nav.logout")}
            </button>
          ) : (
            <Link to="/login">{t("nav.login")}</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
