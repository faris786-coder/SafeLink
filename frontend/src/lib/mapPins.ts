import L from "leaflet";
import type { FacilityCategory } from "./healthFacilities";

// A small fixed set of (color, glyph) combinations repeats across every
// marker on screen (8 facility categories + a handful of mesh statuses) -
// caching means re-rendering 50-150 facility pins reuses the same handful of
// L.DivIcon instances instead of building a new SVG string + icon object for
// every single one, every time the facilities list refreshes.
const pinIconCache = new Map<string, L.DivIcon>();

/** Classic Google-Maps-style teardrop pin, built as an inline SVG DivIcon so
 *  it renders crisp at any zoom without separate image assets. `glyph` is a
 *  one-or-two-character label drawn in the pin's head (e.g. "H", "C", "Rx"). */
export function createPinIcon(fillColor: string, glyph: string, size = 34): L.DivIcon {
  const key = `${fillColor}:${glyph}:${size}`;
  const cached = pinIconCache.get(key);
  if (cached) return cached;

  const w = size;
  const h = Math.round(size * 1.33);
  const svg = `
    <svg width="${w}" height="${h}" viewBox="0 0 30 40" xmlns="http://www.w3.org/2000/svg">
      <path d="M15 0C6.7 0 0 6.7 0 15c0 11 15 25 15 25s15-14 15-25C30 6.7 23.3 0 15 0z"
            fill="${fillColor}" stroke="#1a1918" stroke-width="1.5"/>
      <circle cx="15" cy="15" r="9" fill="#ffffff"/>
      <text x="15" y="19.5" font-size="10" font-weight="700" text-anchor="middle" fill="${fillColor}" font-family="sans-serif">${glyph}</text>
    </svg>
  `;
  const icon = L.divIcon({
    html: svg,
    className: "safelink-pin",
    iconSize: [w, h],
    iconAnchor: [w / 2, h],
    popupAnchor: [0, -h + 4],
  });
  pinIconCache.set(key, icon);
  return icon;
}

export const PIN_COLORS = {
  meshHigh: "#22c55e",
  meshMedium: "#eab308",
  meshLow: "#f97316",
  meshDepleted: "#ef4444",
  meshUnknown: "#6b7280",
  me: "#fb923c",
} as const;

export const CATEGORY_COLOR: Record<FacilityCategory, string> = {
  hospital: "#1e3a8a",
  clinic: "#0e7490",
  doctors: "#2563eb",
  pharmacy: "#7e22ce",
  laboratory: "#b45309",
  blood_bank: "#be123c",
  dentist: "#0f766e",
  optometrist: "#4338ca",
};

export const CATEGORY_GLYPH: Record<FacilityCategory, string> = {
  hospital: "H",
  clinic: "C",
  doctors: "Dr",
  pharmacy: "Rx",
  laboratory: "Lb",
  blood_bank: "B+",
  dentist: "Dn",
  optometrist: "Eye",
};
