/**
 * Clock helpers for the place on screen. The forecast and every "now" in the interface are in that place's own time
 * zone, wherever the visitor's device is. A scenario without a zone (the bundled Delhi demos) is India, "IST".
 */

export const IST = "Asia/Kolkata";

/** The current hour of the day (0-23) in `zone`. */
export const hourIn = (zone: string = IST): number =>
  Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: zone }).format(new Date()));

/** "14:05 IST": a moment (epoch milliseconds) as a 24-hour clock time in `zone`, for "updated at" labels. */
export function clockIn(epochMs: number, zone: string = IST): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: zone,
    timeZoneName: "short",
  }).formatToParts(new Date(epochMs));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  // en-GB spells India's zone "GMT+5:30"; people here say IST.
  const name = zone === IST ? "IST" : get("timeZoneName");
  return `${get("hour")}:${get("minute")} ${name}`;
}
