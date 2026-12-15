import { describe, expect, it } from "vitest";
import { DEFAULT_ZONE, timezoneFor } from "./timezone";

describe("timezoneFor", () => {
  it("resolves places around the world", () => {
    expect(timezoneFor(28.61, 77.2)).toBe("Asia/Kolkata");
    expect(timezoneFor(51.5, -0.12)).toBe("Europe/London");
    expect(timezoneFor(6.45, 3.4)).toBe("Africa/Lagos");
    expect(timezoneFor(40.7, -74)).toBe("America/New_York");
    expect(timezoneFor(-33.87, 151.21)).toBe("Australia/Sydney");
  });

  it("falls back to India's zone for a coordinate it cannot resolve", () => {
    expect(timezoneFor(Number.NaN, 0)).toBe(DEFAULT_ZONE);
  });
});
