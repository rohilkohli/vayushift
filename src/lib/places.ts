/** A place a visitor can look at: a name to show, and the point its forecast is fetched for. */
export interface Place {
  name: string;
  /** "Maharashtra, India": what tells two places with the same name apart. May be empty. */
  region: string;
  lat: number;
  lng: number;
}

/** The longest query the search accepts, in characters. */
export const MAX_PLACE_QUERY = 80;

/** Trims and collapses whitespace so "  New   York " and "new york" share a cache entry and a rate-limit cost. */
export function normalizePlaceQuery(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const q = raw.replace(/\s+/g, " ").trim();
  // eslint-disable-next-line no-control-regex -- rejecting control characters is the point
  return q.length >= 2 && q.length <= MAX_PLACE_QUERY && !/[\u0000-\u001f\u007f<>]/.test(q) ? q : null;
}

/** Accepts "19.07, 72.88" or "19.07 72.88" (decimal degrees); null for anything else or an out-of-range pair. */
export function parseCoordinateText(text: string): { lat: number; lng: number } | null {
  const m = /^\s*(-?\d{1,3}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(text);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
