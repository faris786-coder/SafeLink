import type { ComponentType, SVGProps } from "react";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router-dom";
import { IconAdmin, IconCourier, IconMap, IconMesh, IconReport } from "./icons";
import { RoleLockedTab } from "./RoleLockedTab";
import { useAuthStore } from "../store/auth";

interface Tab {
  to: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  /** Tabs with no `roles` are visible to everyone, including logged-out viewers. */
  roles?: Array<"admin" | "clinic" | "courier">;
  roleLabel?: string;
}

const TABS: Tab[] = [
  { to: "/", Icon: IconMesh, label: "nav.meshStatus" },
  { to: "/map", Icon: IconMap, label: "nav.map" },
  { to: "/new", Icon: IconReport, label: "nav.reportStock", roles: ["admin", "clinic"], roleLabel: "Admin or Clinic" },
  { to: "/sync", Icon: IconCourier, label: "nav.courier", roles: ["admin", "clinic", "courier"], roleLabel: "Admin, Clinic, or Courier" },
  // No role gate here - AdminPage itself shows a passphrase unlock screen to
  // non-admins instead of silently blocking the tab, so there's somewhere
  // to actually enter it.
  { to: "/admin", Icon: IconAdmin, label: "nav.adminAudit" },
];

export function BottomNav() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-10 border-t border-gray-200 bg-white/95 shadow-[0_-4px_12px_rgba(0,0,0,0.04)] backdrop-blur dark:border-gray-800 dark:bg-gray-900/95"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto flex max-w-2xl">
        {TABS.map((tab) => {
          // Logged-out visitors fall through to the normal link, which
          // ProtectedRoute sends to /login - "requires X role" would be the
          // wrong message for someone who isn't logged in at all.
          const wrongRole = !!user && !!tab.roles && !tab.roles.includes(user.role as never);

          if (wrongRole) {
            return (
              <RoleLockedTab
                key={tab.to}
                icon={<tab.Icon className="h-5 w-5" />}
                label={t(tab.label)}
                roleLabel={tab.roleLabel ?? "a different"}
              />
            );
          }

          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                "group relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-medium " +
                (isActive ? "text-brand-700 dark:text-brand-400" : "text-gray-500")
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
                  <tab.Icon
                    className={
                      "h-5 w-5 transition-transform duration-150 " +
                      (isActive ? "scale-110" : "scale-100 group-active:scale-90")
                    }
                  />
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
