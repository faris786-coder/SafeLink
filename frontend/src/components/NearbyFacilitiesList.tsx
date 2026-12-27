import { haversineKm } from "../lib/geo";
import type { Node, StockItemRead, StockStatus } from "../types";

const SEVERITY: Record<StockStatus, number> = { HIGH: 0, MEDIUM: 1, LOW: 2, DEPLETED: 3 };
const DOT_COLOR: Record<StockStatus, string> = {
  HIGH: "bg-green-500",
  MEDIUM: "bg-yellow-500",
  LOW: "bg-orange-500",
  DEPLETED: "bg-red-500",
};
const STATUS_WORD: Record<StockStatus, string> = {
  HIGH: "high",
  MEDIUM: "medium",
  LOW: "low",
  DEPLETED: "depleted",
};

function worst(items: StockItemRead[], types: string[]): StockItemRead | null {
  const matching = items.filter((i) => types.includes(i.item));
  if (matching.length === 0) return null;
  return matching.reduce((a, b) => (SEVERITY[b.status] > SEVERITY[a.status] ? b : a));
}

const BLOOD = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];

interface Props {
  nodes: Node[];
  stockByNode: Map<string, StockItemRead[]>;
  myPos: [number, number] | null;
  onSelect: (lat: number, lng: number) => void;
  dark?: boolean;
}

/** Nearby SafeLink mesh nodes with their live-reported blood/oxygen/bed
 *  status - the one thing plain OpenStreetMap data can't show, since it's
 *  this app's own courier/clinic-reported stock data, ranked by distance. */
export function NearbyFacilitiesList({ nodes, stockByNode, myPos, onSelect, dark }: Props) {
  if (nodes.length === 0) return null;

  const entries = nodes
    .map((n) => ({
      node: n,
      distanceKm: myPos ? haversineKm(myPos[0], myPos[1], n.lat, n.lng) : null,
      items: stockByNode.get(n.id) ?? [],
    }))
    .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
    .slice(0, 8);

  return (
    <div
      className={
        "absolute inset-x-0 bottom-0 z-[6] flex gap-2 overflow-x-auto p-2 " +
        (dark ? "bg-gradient-to-t from-black/90 to-transparent" : "bg-gradient-to-t from-white/95 to-transparent")
      }
    >
      {entries.map((e) => {
        const blood = worst(e.items, BLOOD);
        const oxygen = worst(e.items, ["OXYGEN"]);
        const beds = worst(e.items, ["BEDS"]);
        const statusSummary = (name: string, s: StockItemRead | null) => `${name} ${s ? STATUS_WORD[s.status] : "not reported"}`;
        return (
          <button
            key={e.node.id}
            onClick={() => onSelect(e.node.lat, e.node.lng)}
            aria-label={
              `${e.node.name}, mesh node` +
              (e.distanceKm !== null ? `, ${e.distanceKm.toFixed(1)} km away` : "") +
              `. ${statusSummary("Blood", blood)}, ${statusSummary("oxygen", oxygen)}, ${statusSummary("beds", beds)}.`
            }
            className={
              "flex min-w-[140px] shrink-0 flex-col gap-1 rounded-lg border px-2.5 py-2 text-left shadow-md " +
              (dark ? "border-gray-700 bg-gray-900 text-gray-100" : "border-gray-200 bg-white text-gray-900")
            }
          >
            <p className="truncate text-xs font-bold">{e.node.name}</p>
            <div className="flex items-center justify-between">
              <span className={"text-[10px] font-semibold uppercase " + (dark ? "text-gray-400" : "text-gray-500")}>
                Mesh node
              </span>
              {e.distanceKm !== null && (
                <span className="text-[10px] font-bold tabular-nums">{e.distanceKm.toFixed(1)} km</span>
              )}
            </div>
            {/* Color-coded dots for sighted users at a glance; the button's
                aria-label above carries the same information in words. */}
            <div aria-hidden="true" className="flex gap-1">
              <span className={"h-1.5 w-1.5 rounded-full " + (blood ? DOT_COLOR[blood.status] : "bg-gray-300 dark:bg-gray-700")} />
              <span className={"h-1.5 w-1.5 rounded-full " + (oxygen ? DOT_COLOR[oxygen.status] : "bg-gray-300 dark:bg-gray-700")} />
              <span className={"h-1.5 w-1.5 rounded-full " + (beds ? DOT_COLOR[beds.status] : "bg-gray-300 dark:bg-gray-700")} />
            </div>
          </button>
        );
      })}
    </div>
  );
}
