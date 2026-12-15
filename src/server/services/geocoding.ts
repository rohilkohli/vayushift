import type { Place } from "@/lib/places";
import { unavailable } from "../errors";
import type { Logger } from "../logger";
import type { Cache } from "../ports";

export interface GeocodingProvider {
  search(query: string): Promise<Place[]>;
}

export interface GeocodingDeps {
  provider: GeocodingProvider | undefined;
  cache: Cache;
  log: Logger;
  /** How long an answer is reused. Place names do not change by the hour, so this is long. */
  cacheMs: number;
}

/**
 * Place name to coordinates. Answers are cached by the normalised query so repeat searches cost nothing upstream,
 * and a cache outage costs the cache, not the request. The visitor's exact position is never involved: only the text
 * they typed leaves this server, and only to the geocoder.
 */
export class GeocodingService {
  constructor(private readonly deps: GeocodingDeps) {}

  async search(query: string): Promise<Place[]> {
    const { provider, cache, log, cacheMs } = this.deps;
    if (!provider) throw unavailable("Place search is not available right now.");
    const key = `geo:v1:${query.toLowerCase()}`;

    const cached = await cache.get<Place[]>(key).catch((err) => {
      log.warn("geocode cache read failed", { err });
      return undefined;
    });
    if (cached) return cached.value;

    try {
      const places = await provider.search(query);
      await cache.set(key, places, cacheMs).catch((err) => log.warn("geocode cache write failed", { err }));
      return places;
    } catch (err) {
      log.warn("geocoder failed", { err });
      throw unavailable("Place search is not available right now.", err);
    }
  }
}
