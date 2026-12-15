import { describe, expect, it } from "vitest";
import { normalizePlaceQuery, parseCoordinateText } from "./places";

describe("normalizePlaceQuery", () => {
  it("trims and collapses whitespace", () => {
    expect(normalizePlaceQuery("  New   York ")).toBe("New York");
  });
  it("rejects missing, too short, too long, and markup or control characters", () => {
    expect(normalizePlaceQuery(null)).toBeNull();
    expect(normalizePlaceQuery(42)).toBeNull();
    expect(normalizePlaceQuery("a")).toBeNull();
    expect(normalizePlaceQuery("x".repeat(81))).toBeNull();
    expect(normalizePlaceQuery("<script>")).toBeNull();
    expect(normalizePlaceQuery("Pu\u0007ne")).toBeNull();
  });
  it("keeps non-Latin names", () => {
    expect(normalizePlaceQuery("पुणे")).toBe("पुणे");
  });
});

describe("parseCoordinateText", () => {
  it("accepts comma or space separated decimal degrees", () => {
    expect(parseCoordinateText("19.07, 72.88")).toEqual({ lat: 19.07, lng: 72.88 });
    expect(parseCoordinateText(" -33.87 151.21 ")).toEqual({ lat: -33.87, lng: 151.21 });
  });
  it("rejects names, out-of-range values and extra parts", () => {
    expect(parseCoordinateText("Mumbai")).toBeNull();
    expect(parseCoordinateText("95, 10")).toBeNull();
    expect(parseCoordinateText("10, 200")).toBeNull();
    expect(parseCoordinateText("1, 2, 3")).toBeNull();
  });
});
