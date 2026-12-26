import { type ReactNode, useState } from "react";
import { IconSparkles } from "./icons";

export interface EmptyStateAction {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  variant?: "primary" | "secondary";
}

interface ActionableEmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
  /** Real next steps the user can actually take right now - not decoration. */
  actions?: EmptyStateAction[];
  /** Clearly-labeled, non-persisted preview content shown behind a toggle,
   *  so a brand-new user can see what this screen looks like with data
   *  before any real node exists. */
  demoContent?: ReactNode;
}

export function ActionableEmptyState({
  icon = "📭",
  title,
  description,
  actions = [],
  demoContent,
}: ActionableEmptyStateProps) {
  const [showDemo, setShowDemo] = useState(false);

  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white px-6 py-8 text-center shadow-md dark:border-gray-800 dark:bg-gray-900">
      <span className="text-3xl opacity-80">{icon}</span>
      <p className="font-serif text-base font-medium">{title}</p>
      {description && <p className="max-w-xs text-sm text-gray-500">{description}</p>}

      {(actions.length > 0 || demoContent) && (
        <div className="mt-3 flex w-full max-w-xs flex-col gap-2">
          {actions.map((a) => (
            <button
              key={a.label}
              onClick={a.onClick}
              className={
                "flex items-center justify-center gap-2 rounded-lg p-2.5 text-sm font-bold transition-shadow " +
                (a.variant === "secondary"
                  ? "bg-gray-800 text-white dark:bg-gray-700"
                  : "bg-brand-700 text-white hover:shadow-md")
              }
            >
              {a.icon}
              {a.label}
            </button>
          ))}
          {demoContent && (
            <button
              onClick={() => setShowDemo((v) => !v)}
              className="flex items-center justify-center gap-2 rounded-lg border border-gray-200 p-2.5 text-sm font-bold text-gray-600 dark:border-gray-800 dark:text-gray-300"
            >
              <IconSparkles className="h-4 w-4" />
              {showDemo ? "Hide demo preview" : "Preview demo node"}
            </button>
          )}
        </div>
      )}

      {showDemo && demoContent && (
        <div className="stagger-item mt-3 w-full">
          <div className="mb-2 flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-600 dark:text-brand-400">
            <IconSparkles className="h-3 w-3" /> Demo preview - not real data
          </div>
          {demoContent}
        </div>
      )}
    </div>
  );
}
