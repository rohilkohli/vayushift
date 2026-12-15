import { describe, expect, it } from "vitest";
import { IST, clockIn, hourIn } from "./ist";

describe("clock helpers", () => {
  it("names India's zone IST and shifts the time", () => {
    expect(clockIn(Date.UTC(2026, 10, 20, 8, 35))).toBe("14:05 IST");
    expect(clockIn(Date.UTC(2026, 10, 20, 8, 35), IST)).toBe("14:05 IST");
  });
  it("shows another place's own wall-clock time", () => {
    expect(clockIn(Date.UTC(2026, 10, 20, 8, 35), "Europe/London")).toMatch(/^08:35 /);
    expect(clockIn(Date.UTC(2026, 10, 20, 8, 35), "Africa/Lagos")).toMatch(/^09:35 /);
  });
  it("reads the current hour in a zone", () => {
    expect(hourIn("Pacific/Kiritimati")).toBeGreaterThanOrEqual(0);
    expect(hourIn("Pacific/Kiritimati")).toBeLessThanOrEqual(23);
    expect(hourIn()).toBe(hourIn(IST));
  });
});
