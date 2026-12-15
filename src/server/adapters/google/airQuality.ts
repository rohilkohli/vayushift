import type { AirScenario, HourlyAir } from "@/lib/types";
import { DEFAULT_ZONE, timezoneFor } from "../../geo/timezone";
import type { AirQualityProvider } from "../../services/airQuality";

const ENDPOINT = "https://airquality.googleapis.com/v1/forecast:lookup";
const TIMEOUT_MS = 6000;

interface ForecastResponse {
  hourlyForecasts?: Array<{
    dateTime?: string;
    pollutants?: Array<{ code?: string; concentration?: { value?: number } }>;
  }>;
}

/** The hour of the day (0-23) of an instant in the place's own zone. */
const localHour = (iso: string, timeZone: string) =>
  Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone }).format(new Date(iso)));

/**
 * Converts a Google Air Quality `forecast:lookup` response to a 24-slot local-hour series (hours in `timeZone`, India by default).
 * Returns null when fewer than 12 usable PM2.5 readings are present; missing hours are filled
 * from the nearest known hour.
 */
export function parseForecast(body: unknown, timeZone: string = DEFAULT_ZONE): HourlyAir[] | null {
  const list = (body as ForecastResponse)?.hourlyForecasts;
  if (!Array.isArray(list)) return null;
  const byHour = indexByLocalHour(list, timeZone);
  if (byHour.size < 12) return null;
  const known = [...byHour.keys()];
  return Array.from({ length: 24 }, (_, hour) => ({
    hour,
    pm25: Math.round(byHour.get(hour) ?? byHour.get(nearestHour(known, hour)) ?? 0),
  }));
}

type Forecast = NonNullable<ForecastResponse["hourlyForecasts"]>[number];

/** The first usable PM2.5 reading for each local hour; entries with a bad time or value are skipped. */
function indexByLocalHour(list: Forecast[], timeZone: string): Map<number, number> {
  const byHour = new Map<number, number>();
  for (const f of list) {
    const pm = f.pollutants?.find((p) => p.code === "pm25")?.concentration?.value;
    if (typeof f.dateTime !== "string" || typeof pm !== "number" || !Number.isFinite(pm) || pm < 0) continue;
    const h = localHour(f.dateTime, timeZone);
    if (Number.isInteger(h) && !byHour.has(h)) byHour.set(h, pm);
  }
  return byHour;
}

/** Distance between two hours of the day, going the short way round midnight. */
const hourGap = (a: number, b: number) => Math.min(Math.abs(a - b), 24 - Math.abs(a - b));

/** The known hour closest to `hour`, used to fill a gap in the forecast. */
const nearestHour = (known: number[], hour: number) =>
  known.reduce((best, k) => (hourGap(k, hour) < hourGap(best, hour) ? k : best), known[0]);

/** Google Maps Platform Air Quality API. The key travels in a header, never in the URL. */
export class GoogleAirQualityProvider implements AirQualityProvider {
  constructor(
    private readonly apiKey: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async fetchScenario(lat: number, lng: number): Promise<AirScenario> {
    // The next whole hour onward: the API forecasts the future, and a period must not start in the past.
    // Whole UTC hours: rounding in local time would start at :30 past the hour on an IST machine.
    const start = new Date();
    start.setUTCMinutes(0, 0, 0);
    start.setTime(start.getTime() + 3600 * 1000);
    const end = new Date(start.getTime() + 24 * 3600 * 1000);
    const res = await this.fetchImpl(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": this.apiKey },
      body: JSON.stringify({
        location: { latitude: lat, longitude: lng },
        // startTime / endTime are NOT top-level fields: they live inside `period` (Google answers 400 otherwise).
        period: { startTime: start.toISOString(), endTime: end.toISOString() },
        extraComputations: ["POLLUTANT_CONCENTRATION"],
        pageSize: 24,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Air Quality API responded ${res.status}`);
    const timezone = timezoneFor(lat, lng);
    const hourly = parseForecast(await res.json(), timezone);
    if (!hourly) throw new Error("Air Quality API returned too little PM2.5 data");
    return {
      id: "live",
      name: "Your location",
      area: "Live forecast",
      lat,
      lng,
      hourly,
      source: "live",
      fetchedAt: Date.now(),
      provider: "Google Air Quality API",
      timezone,
    };
  }
}
