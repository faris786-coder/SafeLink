import { type ReactNode, useEffect, useState } from "react";
import { IconLock } from "./icons";

interface RoleLockedTabProps {
  icon: ReactNode;
  label: string;
  roleLabel: string;
}

/** A bottom-nav destination the current user can't open. Rather than
 *  silently redirecting home (confusing - "why did Admin not open?"), it
 *  explains exactly why on tap, then dismisses itself. */
export function RoleLockedTab({ icon, label, roleLabel }: RoleLockedTabProps) {
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    if (!showHint) return;
    const timer = setTimeout(() => setShowHint(false), 2200);
    return () => clearTimeout(timer);
  }, [showHint]);

  return (
    <button
      type="button"
      onClick={() => setShowHint(true)}
      className="group relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-medium text-gray-400"
      aria-label={label + " - requires " + roleLabel + " role"}
    >
      {showHint && (
        <span className="stagger-item absolute -top-8 z-20 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1.5 text-[10px] font-semibold text-white shadow-lg dark:bg-gray-700">
          Requires {roleLabel} role
        </span>
      )}
      <span className="relative inline-flex">
        {icon}
        <span className="absolute -right-1.5 -top-1.5 flex h-3 w-3 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
          <IconLock className="h-2 w-2" />
        </span>
      </span>
      {label}
    </button>
  );
}
