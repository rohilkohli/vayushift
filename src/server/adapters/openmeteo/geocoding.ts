import type { Place } from "@/lib/places";
import type { GeocodingProvider } from "../../services/geocoding";

const ENDPOINT = "https://geocoding-api.open-meteo.com/v1/search";
const TIMEOUT_MS = 5000;
const MAX_RESULTS = 5;

const text = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max) : "");

/** Coordinates to about 110 m: enough to name a place, and it keeps cache keys and forecasts per-neighbourhood. */
const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** Reads an Open-Meteo geocoding body defensively: anything unexpected is skipped, never thrown. */
export function parseGeocoding(body: unknown): Place[] {
  const results = (body as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) return [];
  const places: Place[] = [];
  for (const r of results.slice(0, MAX_RESULTS)) {
    const o = (r ?? {}) as Record<string, unknown>;
    const name = text(o.name, 60).trim();
    const { latitude, longitude } = o;
    if (!name || typeof latitude !== "number" || typeof longitude !== "number") continue;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) continue;
    const region = [text(o.admin1, 40), text(o.country, 40)].filter(Boolean).join(", ");
    places.push({ name, region, lat: round3(latitude), lng: round3(longitude) });
  }
  return places;
}

/** Open-Meteo's geocoder: free, keyless, worldwide. The visitor's query is the only thing sent to it. */
export class OpenMeteoGeocoder implements GeocodingProvider {
  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  async search(query: string): Promise<Place[]> {
    const params = new URLSearchParams({ name: query, count: String(MAX_RESULTS), language: "en", format: "json" });
    const res = await this.fetchImpl(`${ENDPOINT}?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
    if (!res.ok) throw new Error(`Geocoder responded ${res.status}`);
    return parseGeocoding(await res.json());
  }
}
