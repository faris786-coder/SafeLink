import { useState } from "react";
import { useTranslation } from "react-i18next";
import { speak } from "../lib/voiceAssist";
import type { Node, StockItemRead, StockItemType, StockStatus } from "../types";

const BLOOD_TYPES: StockItemType[] = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];
const RANK: Record<StockStatus, number> = { HIGH: 3, MEDIUM: 2, LOW: 1, DEPLETED: 0 };

function bestNodeFor(
  nodes: Node[],
  stockByNode: Map<string, StockItemRead[]>,
  types: StockItemType[]
): { node: Node; item: StockItemRead } | null {
  let best: { node: Node; item: StockItemRead } | null = null;
  for (const node of nodes) {
    for (const item of (stockByNode.get(node.id) ?? []).filter((i) => types.includes(i.item))) {
      if (!best || RANK[item.status] > RANK[best.item.status]) best = { node, item };
    }
  }
  return best;
}

interface Props {
  nodes: Node[];
  stockByNode: Map<string, StockItemRead[]>;
}

const CODES: { code: string; label: string }[] = [
  { code: "1", label: "Mesh" },
  { code: "2", label: "Blood" },
  { code: "3", label: "Oxygen" },
  { code: "4", label: "Beds" },
  { code: "5", label: "First aid" },
];

/** Numeric quick-dial codes for hands-free or low-literacy use - tap a big
 *  number instead of reading a card, matching the keypad mental model of a
 *  phone dial pad rather than a touchscreen list. */
export function VoiceQuickDial({ nodes, stockByNode }: Props) {
  const { i18n } = useTranslation();
  const [activeCode, setActiveCode] = useState<string | null>(null);

  function announce(text: string, code: string) {
    setActiveCode(code);
    speak(text, i18n.language);
    setTimeout(() => setActiveCode(null), 700);
  }

  function dial(code: string) {
    switch (code) {
      case "1":
        announce(
          nodes.length > 0
            ? `${nodes.length} mesh node${nodes.length === 1 ? "" : "s"} known on this device.`
            : "No mesh nodes registered yet.",
          code
        );
        return;
      case "2": {
        const best = bestNodeFor(nodes, stockByNode, BLOOD_TYPES);
        announce(
          best ? `${best.node.name}: ${best.item.item} is ${best.item.status.toLowerCase()}.` : "No blood reports available yet.",
          code
        );
        return;
      }
      case "3": {
        const best = bestNodeFor(nodes, stockByNode, ["OXYGEN"]);
        announce(best ? `${best.node.name}: oxygen is ${best.item.status.toLowerCase()}.` : "No oxygen reports available yet.", code);
        return;
      }
      case "4": {
        const best = bestNodeFor(nodes, stockByNode, ["BEDS"]);
        announce(best ? `${best.node.name}: beds are ${best.item.status.toLowerCase()}.` : "No bed reports available yet.", code);
        return;
      }
      case "5":
        announce(
          "Stay calm. Call your local emergency number. Apply firm, direct pressure to any bleeding. Keep the person still and warm until help arrives.",
          code
        );
        return;
    }
  }

  return (
    <div className="mb-4 rounded-xl border border-gray-200 bg-white p-3 shadow-md dark:border-gray-800 dark:bg-gray-900">
      <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-gray-500">Voice quick-dial</p>
      <div className="grid grid-cols-5 gap-2">
        {CODES.map((c) => (
          <button
            key={c.code}
            onClick={() => dial(c.code)}
            aria-label={`Quick-dial ${c.code}: ${c.label}`}
            className={
              "flex h-12 w-full min-w-[48px] flex-col items-center justify-center rounded-lg border text-base font-bold tabular-nums transition-transform active:scale-95 " +
              (activeCode === c.code
                ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-400"
                : "border-gray-200 text-gray-600 dark:border-gray-800 dark:text-gray-300")
            }
          >
            {c.code}
          </button>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-5 gap-2 text-center text-[9px] text-gray-400">
        {CODES.map((c) => (
          <span key={c.code}>{c.label}</span>
        ))}
      </div>
    </div>
  );
}
