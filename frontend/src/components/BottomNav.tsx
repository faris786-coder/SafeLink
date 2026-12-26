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
  { to: "/new", icon: "➕", label: "nav.reportStock", roles: ["admin", "clinic"] },
  { to: "/sync", icon: "🚶", label: "nav.courier", roles: ["admin", "clinic", "courier"] },
  { to: "/admin", icon: "🛡️", label: "nav.adminAudit", roles: ["admin"] },
];

export function BottomNav() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      <div className="mx-auto flex max-w-2xl">
        {TABS.map((tab) => {
          const unlocked = !tab.roles || (user && tab.roles.includes(user.role as never));
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                "flex flex-1 flex-col items-center gap-0.5 py-2 text-xs " +
                (isActive ? "text-brand-700 dark:text-brand-400" : "text-gray-500") +
                (unlocked ? "" : " opacity-40")
              }
            >
              <span className="text-lg leading-none">{tab.icon}</span>
              {t(tab.label)}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
