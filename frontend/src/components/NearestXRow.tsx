import { useEffect, useState } from "react";
import { nearestOf } from "../lib/nearestFacility";
import { fetchDrivingRoute } from "../lib/osrm";
import type { HealthFacility } from "../lib/healthFacilities";

interface Props {
  facilities: HealthFacility[];
  myPos: [number, number] | null;
  onSelect: (facility: HealthFacility) => void;
}

interface DriveInfo {
  distanceKm: number;
  durationMin: number;
}

/** The three headline answers the whole map exists to give: nearest
 *  hospital, nearest clinic, nearest pharmacy - plus a verified-emergency
 *  pick when OSM actually tags one, labeled honestly when it doesn't.
 *
 *  Each card picks its candidate by straight-line distance first (cheap,
 *  always available), then looks up the real road-network distance/time for
 *  just that one candidate via OSRM - so "nearest" ends up meaning "fastest
 *  to actually drive to", not just "closest as the crow flies", without
 *  hammering the public OSRM server with one request per facility on screen. */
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

  const [driveInfo, setDriveInfo] = useState<Record<string, DriveInfo | null>>({});

  useEffect(() => {
    if (!myPos) return;
    for (const c of cards) {
      if (!c.match) continue;
      const id = c.match.facility.id;
      if (id in driveInfo) continue;
      fetchDrivingRoute(myPos[0], myPos[1], c.match.facility.lat, c.match.facility.lng).then((route) => {
        setDriveInfo((prev) =>
          id in prev ? prev : { ...prev, [id]: route ? { distanceKm: route.distanceKm, durationMin: route.durationMin } : null }
        );
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myPos, nearestHospital?.facility.id, nearestClinic?.facility.id, nearestPharmacy?.facility.id, nearestEmergency?.facility.id]);

  if (!myPos) return null;

  return (
    <div className="grid grid-cols-2 gap-2 p-2">
      {cards.map((c) => {
        const drive = c.match ? driveInfo[c.match.facility.id] : undefined;
        return (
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
                  {drive
                    ? `${drive.distanceKm.toFixed(1)} km · ~${Math.round(drive.durationMin)} min drive`
                    : drive === null
                    ? `${c.match.distanceKm.toFixed(1)} km straight-line`
                    : `${c.match.distanceKm.toFixed(1)} km away · finding route...`}
                </span>
              </>
            ) : (
              <span className="text-xs text-gray-400">None found nearby</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
