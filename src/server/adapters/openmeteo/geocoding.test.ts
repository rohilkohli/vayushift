import { describe, expect, it, vi } from "vitest";
import { OpenMeteoGeocoder, parseGeocoding } from "./geocoding";

const ok = (data: unknown) => vi.fn().mockResolvedValue(new Response(JSON.stringify(data), { status: 200 }));

describe("parseGeocoding", () => {
  it("keeps valid places, builds the region and rounds coordinates", () => {
    const places = parseGeocoding({
      results: [{ name: "Pune", admin1: "Maharashtra", country: "India", latitude: 18.51957, longitude: 73.85535 }],
    });
    expect(places).toEqual([{ name: "Pune", region: "Maharashtra, India", lat: 18.52, lng: 73.855 }]);
  });

  it("skips entries with no name, a bad type, or out-of-range coordinates", () => {
    expect(
      parseGeocoding({
        results: [
          { latitude: 1, longitude: 2 },
          { name: "Bad", latitude: "1", longitude: 2 },
          { name: "Far", latitude: 91, longitude: 0 },
          { name: "Wide", latitude: 0, longitude: 181 },
          { name: "NaN", latitude: Number.NaN, longitude: 0 },
          null,
        ],
      }),
    ).toEqual([]);
  });

  it("truncates long text, tolerates a missing region, and caps the count", () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ name: "x".repeat(200), latitude: i, longitude: i }));
    const places = parseGeocoding({ results: many });
    expect(places).toHaveLength(5);
    expect(places[0].name).toHaveLength(60);
    expect(places[0].region).toBe("");
  });

  it("returns an empty list for unexpected bodies", () => {
    expect(parseGeocoding(null)).toEqual([]);
    expect(parseGeocoding({})).toEqual([]);
    expect(parseGeocoding({ results: "no" })).toEqual([]);
  });
});

describe("OpenMeteoGeocoder", () => {
  it("sends only the query, with a timeout, and parses the answer", async () => {
    const fetchImpl = ok({ results: [{ name: "Lagos", latitude: 6.45, longitude: 3.39 }] });
    const places = await new OpenMeteoGeocoder(fetchImpl as unknown as typeof fetch).search("Lagos");
    const [url, init] = fetchImpl.mock.calls[0];
    expect(new URL(String(url)).searchParams.get("name")).toBe("Lagos");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(places[0]).toMatchObject({ name: "Lagos" });
  });

  it("throws when the geocoder answers with an error status", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response("nope", { status: 500 }));
    await expect(new OpenMeteoGeocoder(fetchImpl as unknown as typeof fetch).search("Lagos")).rejects.toThrow(/500/);
  });
});
