import { nearestOf } from "../lib/nearestFacility";
import type { HealthFacility } from "../lib/healthFacilities";

interface Props {
  facilities: HealthFacility[];
  myPos: [number, number] | null;
  onSelect: (facility: HealthFacility) => void;
}

/** The three headline answers the whole map exists to give: nearest
 *  hospital, nearest clinic, nearest pharmacy - plus a verified-emergency
 *  pick when OSM actually tags one, labeled honestly when it doesn't. */
export function NearestXRow({ facilities, myPos, onSelect }: Props) {
  const nearestHospital = nearestOf(facilities, myPos, (f) => f.category === "hospital");
  const nearestClinic = nearestOf(facilities, myPos, (f) => f.category === "clinic" || f.category === "doctors");
  const nearestPharmacy = nearestOf(facilities, myPos, (f) => f.category === "pharmacy");
  const nearestEmergency = nearestOf(facilities, myPos, (f) => f.emergency === true);

  const cards = [
    { label: "Nearest Hospital", match: nearestHospital, icon: "🏥" },
    { label: "Nearest Clinic", match: nearestClinic, icon: "⚕️" },
    { label: "Nearest Pharmacy", match: nearestPharmacy, icon: "💊" },
    {
      label: nearestEmergency ? "Nearest Emergency (verified)" : "Emergency - unverified",
      match: nearestEmergency ?? nearestHospital,
      icon: "🚨",
      fallback: !nearestEmergency,
    },
  ];

  if (!myPos) return null;

  return (
    <div className="grid grid-cols-2 gap-2 p-2">
      {cards.map((c) => (
        <button
          key={c.label}
          disabled={!c.match}
          onClick={() => c.match && onSelect(c.match.facility)}
          className="flex min-h-[64px] flex-col items-start gap-0.5 rounded-lg border border-gray-200 bg-white p-2 text-left shadow-sm disabled:opacity-40 dark:border-gray-800 dark:bg-gray-900"
        >
          <span className="text-[10px] font-bold uppercase tracking-wide text-gray-500">
            {c.icon} {c.label}
          </span>
          {c.match ? (
            <>
              <span className="truncate text-xs font-bold">{c.match.facility.name}</span>
              <span className="text-[10px] font-semibold tabular-nums text-brand-700 dark:text-brand-400">
                {c.match.distanceKm.toFixed(1)} km away
              </span>
            </>
          ) : (
            <span className="text-xs text-gray-400">None found nearby</span>
          )}
        </button>
      ))}
    </div>
  );
}
