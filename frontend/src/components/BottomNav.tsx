import { useTranslation } from "react-i18next";
import { NavLink } from "react-router-dom";
import { useAuthStore } from "../store/auth";

interface Tab {
  to: string;
  icon: string;
  label: string;
  /** Tabs with no `roles` are visible to everyone, including logged-out viewers. */
  roles?: Array<"admin" | "clinic" | "courier">;
}

const TABS: Tab[] = [
  { to: "/", icon: "🏥", label: "nav.meshStatus" },
  { to: "/map", icon: "🗺️", label: "nav.map" },
  { to: "/new", icon: "➕", label: "nav.reportStock", roles: ["admin", "clinic"] },
  { to: "/sync", icon: "🚶", label: "nav.courier", roles: ["admin", "clinic", "courier"] },
  { to: "/admin", icon: "🛡️", label: "nav.adminAudit", roles: ["admin"] },
];

export function BottomNav() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-gray-200 bg-white/95 shadow-[0_-4px_12px_rgba(0,0,0,0.04)] backdrop-blur dark:border-gray-800 dark:bg-gray-900/95">
      <div className="mx-auto flex max-w-2xl">
        {TABS.map((tab) => {
          const unlocked = !tab.roles || (user && tab.roles.includes(user.role as never));
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                "group relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-medium " +
                (isActive ? "text-brand-700 dark:text-brand-400" : "text-gray-500") +
                (unlocked ? "" : " opacity-40")
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={
                      "absolute top-0 h-0.5 w-8 rounded-full bg-brand-600 transition-all duration-200 " +
                      (isActive ? "opacity-100" : "opacity-0")
                    }
                  />
                  <span
                    className={
                      "text-lg leading-none transition-transform duration-150 " +
                      (isActive ? "scale-110" : "scale-100 group-active:scale-90")
                    }
                  >
                    {tab.icon}
                  </span>
                  {t(tab.label)}
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
