import { haversineKm } from "../lib/geo";
import type { OsmHospital } from "../lib/overpass";
import type { Node, StockItemRead, StockStatus } from "../types";

const SEVERITY: Record<StockStatus, number> = { AVAILABLE: 0, LOW: 1, DEPLETED: 2 };
const DOT_COLOR: Record<StockStatus, string> = {
  AVAILABLE: "bg-green-500",
  LOW: "bg-amber-500",
  DEPLETED: "bg-red-500",
};

function worst(items: StockItemRead[], types: string[]): StockItemRead | null {
  const matching = items.filter((i) => types.includes(i.item));
  if (matching.length === 0) return null;
  return matching.reduce((a, b) => (SEVERITY[b.status] > SEVERITY[a.status] ? b : a));
}

const BLOOD = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];

interface Entry {
  key: string;
  name: string;
  lat: number;
  lng: number;
  distanceKm: number | null;
  kind: "mesh" | "hospital" | "clinic" | "pharmacy";
  items: StockItemRead[] | null;
}

interface Props {
  nodes: Node[];
  stockByNode: Map<string, StockItemRead[]>;
  osmFacilities: OsmHospital[];
  myPos: [number, number] | null;
  onSelect: (lat: number, lng: number) => void;
  dark?: boolean;
}

/** Google Maps-style "nearby places" strip: closest mesh nodes and real OSM
 *  facilities, ranked by distance, each tap-to-fly. */
export function NearbyFacilitiesList({ nodes, stockByNode, osmFacilities, myPos, onSelect, dark }: Props) {
  const entries: Entry[] = [
    ...nodes.map((n): Entry => ({
      key: `node-${n.id}`,
      name: n.name,
      lat: n.lat,
      lng: n.lng,
      distanceKm: myPos ? haversineKm(myPos[0], myPos[1], n.lat, n.lng) : null,
      kind: "mesh",
      items: stockByNode.get(n.id) ?? [],
    })),
    ...osmFacilities.map((h): Entry => ({
      key: h.id,
      name: h.name,
      lat: h.lat,
      lng: h.lng,
      distanceKm: myPos ? haversineKm(myPos[0], myPos[1], h.lat, h.lng) : null,
      kind: h.type,
      items: null,
    })),
  ];

  entries.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
  const top = entries.slice(0, 8);

  if (top.length === 0) return null;

  return (
    <div
      className={
        "absolute inset-x-0 bottom-0 z-[6] flex gap-2 overflow-x-auto p-2 " +
        (dark ? "bg-gradient-to-t from-black/90 to-transparent" : "bg-gradient-to-t from-white/95 to-transparent")
      }
    >
      {top.map((e) => {
        const blood = e.items ? worst(e.items, BLOOD) : null;
        const oxygen = e.items ? worst(e.items, ["OXYGEN"]) : null;
        const beds = e.items ? worst(e.items, ["BEDS"]) : null;
        return (
          <button
            key={e.key}
            onClick={() => onSelect(e.lat, e.lng)}
            className={
              "flex min-w-[140px] shrink-0 flex-col gap-1 rounded-lg border px-2.5 py-2 text-left shadow-md " +
              (dark
                ? "border-gray-700 bg-gray-900 text-gray-100"
                : "border-gray-200 bg-white text-gray-900")
            }
          >
            <p className="truncate text-xs font-bold">{e.name}</p>
            <div className="flex items-center justify-between">
              <span className={"text-[10px] font-semibold uppercase " + (dark ? "text-gray-400" : "text-gray-500")}>
                {e.kind === "mesh" ? "Mesh node" : e.kind}
              </span>
              {e.distanceKm !== null && (
                <span className="text-[10px] font-bold tabular-nums">{e.distanceKm.toFixed(1)} km</span>
              )}
            </div>
            {e.kind === "mesh" && (
              <div className="flex gap-1">
                <span className={"h-1.5 w-1.5 rounded-full " + (blood ? DOT_COLOR[blood.status] : "bg-gray-300 dark:bg-gray-700")} />
                <span className={"h-1.5 w-1.5 rounded-full " + (oxygen ? DOT_COLOR[oxygen.status] : "bg-gray-300 dark:bg-gray-700")} />
                <span className={"h-1.5 w-1.5 rounded-full " + (beds ? DOT_COLOR[beds.status] : "bg-gray-300 dark:bg-gray-700")} />
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
