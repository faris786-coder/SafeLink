import { haversineKm } from "../lib/geo";
import { CATEGORY_LABEL, type HealthFacility } from "../lib/healthFacilities";
import { CATEGORY_COLOR } from "../lib/mapPins";

interface Props {
  facilities: HealthFacility[];
  myPos: [number, number] | null;
  onSelect: (facility: HealthFacility) => void;
}

export function FacilityListView({ facilities, myPos, onSelect }: Props) {
  const withDistance = facilities.map((f) => ({
    facility: f,
    distanceKm: myPos ? haversineKm(myPos[0], myPos[1], f.lat, f.lng) : null,
  }));
  withDistance.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));

  if (withDistance.length === 0) {
    return <p className="p-6 text-center text-sm text-gray-500">No facilities found for this filter/area.</p>;
  }

  return (
    <div className="flex flex-col divide-y divide-gray-100 overflow-y-auto dark:divide-gray-800">
      {withDistance.map(({ facility, distanceKm }) => (
        <button
          key={facility.id}
          onClick={() => onSelect(facility)}
          className="flex min-h-[64px] items-center justify-between gap-2 px-4 py-2 text-left"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{facility.name}</p>
            <span
              className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
              style={{ backgroundColor: CATEGORY_COLOR[facility.category] }}
            >
              {CATEGORY_LABEL[facility.category]}
            </span>
          </div>
          {distanceKm !== null && (
            <span className="shrink-0 text-xs font-bold tabular-nums text-brand-700 dark:text-brand-400">
              {distanceKm.toFixed(1)} km
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
