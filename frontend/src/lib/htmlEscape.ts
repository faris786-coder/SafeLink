/** Escapes text before it's interpolated into an HTML string (Leaflet/MapLibre
 *  popups build raw HTML via template strings, not JSX, so React's automatic
 *  escaping doesn't apply). Any field sourced from OpenStreetMap or a clinic's
 *  free-text input is untrusted and must go through this before use. */
export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c));
}
