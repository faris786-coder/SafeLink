interface Props {
  value: string;
  onChange: (v: string) => void;
}

export function HealthSearchBar({ value, onChange }: Props) {
  return (
    <div className="relative px-2">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search hospitals, pharmacies, nearest clinic..."
        className="min-h-[44px] w-full rounded-full border border-gray-200 bg-white px-4 text-sm shadow-sm dark:border-gray-800 dark:bg-gray-900"
      />
      {value && (
        <button
          onClick={() => onChange("")}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400"
          aria-label="Clear search"
        >
          ✕
        </button>
      )}
    </div>
  );
}
