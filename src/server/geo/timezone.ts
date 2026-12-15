import tzLookup from "tz-lookup";

/** Where the bundled Delhi-NCR scenarios live, and the answer when a coordinate cannot be resolved. */
export const DEFAULT_ZONE = "Asia/Kolkata";

/**
 * The IANA time zone of a coordinate, looked up offline from boundary data (about 170 KB, so it stays on the server).
 * The browser never supplies a zone: it is derived from the coordinates here, so it cannot be spoofed to skew the forecast.
 */
export function timezoneFor(lat: number, lng: number): string {
  try {
    const zone = tzLookup(lat, lng);
    new Intl.DateTimeFormat("en-GB", { timeZone: zone }); // throws RangeError for a zone this runtime does not know
    return zone;
  } catch {
    return DEFAULT_ZONE;
  }
}
