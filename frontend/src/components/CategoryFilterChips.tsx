import { CATEGORY_LABEL, type FacilityCategory } from "../lib/healthFacilities";
import { CATEGORY_COLOR } from "../lib/mapPins";

const ALL_CATEGORIES = Object.keys(CATEGORY_LABEL) as FacilityCategory[];

interface Props {
  selected: Set<FacilityCategory>;
  onToggle: (category: FacilityCategory) => void;
  onReset: () => void;
}

export function CategoryFilterChips({ selected, onToggle, onReset }: Props) {
  const allSelected = selected.size === ALL_CATEGORIES.length;
  return (
    <div className="flex gap-1.5 overflow-x-auto px-2 pb-1">
      <button
        onClick={onReset}
        className={
          "min-h-[32px] shrink-0 rounded-full border px-3 text-xs font-bold " +
          (allSelected
            ? "border-brand-600 bg-brand-700 text-white"
            : "border-gray-200 bg-white text-gray-600 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300")
        }
      >
        All
      </button>
      {ALL_CATEGORIES.map((cat) => {
        const active = selected.has(cat);
        return (
          <button
            key={cat}
            onClick={() => onToggle(cat)}
            className={
              "flex min-h-[32px] shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-bold " +
              (active
                ? "border-transparent text-white"
                : "border-gray-200 bg-white text-gray-600 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300")
            }
            style={active ? { backgroundColor: CATEGORY_COLOR[cat] } : undefined}
          >
            {CATEGORY_LABEL[cat]}
          </button>
        );
      })}
    </div>
  );
}
