const MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

// Escapes a value for safe interpolation into generated HTML.
export const esc = (value) =>
  value === null || value === undefined ? "" : String(value).replace(/[&<>"']/g, (c) => MAP[c]);

// Returns a deep copy with every string escaped — use on records before building report HTML.
export function escapeDeep(value) {
  if (typeof value === "string") return esc(value);
  if (Array.isArray(value)) return value.map(escapeDeep);
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const out = {};
    for (const key of Object.keys(value)) out[key] = escapeDeep(value[key]);
    return out;
  }
  return value;
}