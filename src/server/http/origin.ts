/**
 * Cross-origin refusal for routes that write data or spend paid quota. Two browser signals are checked, because
 * neither is sent by every client: Fetch Metadata (`Sec-Fetch-Site`) and the `Origin` header. A non-browser client
 * sends neither and is unaffected; it is bounded by the rate limits and daily budgets instead.
 */
const FOREIGN_FETCH_SITES = new Set(["cross-site", "same-site"]);

const hostOf = (url: string): string | null => {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
};

/** True when a browser says this request was made by a page on another origin. */
export function isForeignRequest(req: Request, publicOrigin: string | undefined): boolean {
  if (FOREIGN_FETCH_SITES.has(req.headers.get("sec-fetch-site") ?? "")) return true;
  const origin = req.headers.get("origin");
  if (origin === null) return false;
  // "null" (sandboxed frames, some redirects) and unparseable values have no host, so they are foreign.
  const from = hostOf(origin);
  if (from === null) return true;
  const ours = [req.headers.get("host"), hostOf(req.url), publicOrigin ? hostOf(publicOrigin) : null];
  return !ours.includes(from);
}
