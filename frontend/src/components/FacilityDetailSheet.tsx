import { useState } from "react";
import { useDialogA11y } from "../hooks/useDialogA11y";
import { isFavorite, toggleFavorite } from "../lib/facilityFavorites";
import { CATEGORY_LABEL, type HealthFacility } from "../lib/healthFacilities";
import { externalNavUrl } from "../lib/osrm";

interface Props {
  facility: HealthFacility;
  distanceKm: number | null;
  onClose: () => void;
  onShowRoute: () => void;
  routeLoading: boolean;
  routeFailed: boolean;
  route: { distanceKm: number; durationMin: number } | null;
}

function Field({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-gray-100 py-2 text-sm last:border-0 dark:border-gray-800">
      <span className="text-gray-500">{label}</span>
      <span className={"text-right font-semibold " + (value ? "" : "italic text-gray-400")}>
        {value || "Not listed"}
      </span>
    </div>
  );
}

export function FacilityDetailSheet({ facility, distanceKm, onClose, onShowRoute, routeLoading, routeFailed, route }: Props) {
  const [fav, setFav] = useState(() => isFavorite(facility.id));
  const dialogRef = useDialogA11y(true, onClose);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={facility.name}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[80vh] w-full max-w-2xl flex-col rounded-t-2xl border-t border-gray-200 bg-white shadow-lg dark:border-gray-800 dark:bg-gray-900"
        style={{ animation: "page-in 220ms var(--ease-spring) both" }}
      >
        <div className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-gray-300 dark:bg-gray-700" />
        <div className="flex shrink-0 items-start justify-between px-5 pt-3">
          <div>
            <h2 className="font-serif text-lg font-semibold">{facility.name}</h2>
            <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
              {CATEGORY_LABEL[facility.category]}
              {facility.emergency && " · Emergency (verified)"}
            </p>
          </div>
          <button onClick={onClose} className="min-h-[44px] min-w-[44px] text-xl text-gray-500" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="overflow-y-auto px-5 pb-6">
          {distanceKm !== null && (
            <p className="mt-2 text-sm font-bold tabular-nums text-brand-700 dark:text-brand-400">
              {distanceKm.toFixed(1)} km straight-line
            </p>
          )}

          <div className="mt-2">
            <Field label="Address" value={facility.address} />
            <Field label="Phone" value={facility.phone} />
            <Field label="Opening hours" value={facility.openingHours} />
            <Field label="Website" value={facility.website} />
          </div>

          {route && (
            <p className="mt-3 rounded-lg bg-brand-50 p-3 text-sm font-bold text-brand-900 dark:bg-brand-950 dark:text-brand-200">
              Road route: {route.distanceKm.toFixed(1)} km · ~{Math.round(route.durationMin)} min driving
            </p>
          )}
          {routeFailed && !route && (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              Couldn't reach the routing service right now — showing straight-line distance only. Tap "Directions"
              below to navigate with your phone's maps app instead.
            </p>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <a
              href={externalNavUrl(facility.lat, facility.lng)}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-[48px] items-center justify-center rounded-lg bg-brand-700 text-sm font-bold text-white"
            >
              Directions
            </a>
            {facility.phone ? (
              <a
                href={`tel:${facility.phone}`}
                className="flex min-h-[48px] items-center justify-center rounded-lg bg-gray-800 text-sm font-bold text-white dark:bg-gray-700"
              >
                Call
              </a>
            ) : (
              <button
                disabled
                className="flex min-h-[48px] items-center justify-center rounded-lg bg-gray-200 text-sm font-bold text-gray-400 dark:bg-gray-800"
              >
                No phone listed
              </button>
            )}
            <button
              onClick={onShowRoute}
              disabled={routeLoading}
              className="flex min-h-[48px] items-center justify-center rounded-lg border border-gray-200 text-sm font-bold disabled:opacity-60 dark:border-gray-800"
            >
              {routeLoading ? "Routing..." : "Show route on map"}
            </button>
            <button
              onClick={() => setFav(toggleFavorite(facility.id))}
              className="flex min-h-[48px] items-center justify-center rounded-lg border border-gray-200 text-sm font-bold dark:border-gray-800"
            >
              {fav ? "★ Saved" : "☆ Save"}
            </button>
          </div>

          <p className="mt-3 text-[11px] text-gray-400">
            From OpenStreetMap. Fields marked "Not listed" aren't verified - call ahead to confirm.
          </p>
        </div>
      </div>
    </div>
  );
}
