import { describe, expect, it, vi } from "vitest";
import type { Place } from "@/lib/places";
import { AppError } from "../errors";
import { createMemoryStorage } from "../adapters/memory";
import { testConfig, testServices } from "../testing";
import { GeocodingService } from "./geocoding";

const pune: Place = { name: "Pune", region: "Maharashtra, India", lat: 18.52, lng: 73.855 };
const setup = (search = vi.fn().mockResolvedValue([pune])) => {
  const { services, logs } = testServices();
  const storage = createMemoryStorage(testConfig().budgets);
  const service = new GeocodingService({ provider: { search }, cache: storage.cache, log: services.logger, cacheMs: 60_000 });
  return { service, search, logs };
};

describe("GeocodingService", () => {
  it("returns the provider's places and serves repeats, in any letter case, from the cache", async () => {
    const { service, search } = setup();
    expect(await service.search("Pune")).toEqual([pune]);
    expect(await service.search("pune")).toEqual([pune]);
    expect(search).toHaveBeenCalledTimes(1);
  });

  it("is unavailable, not a crash, with no provider", async () => {
    const { services } = testServices();
    const storage = createMemoryStorage(testConfig().budgets);
    const service = new GeocodingService({ provider: undefined, cache: storage.cache, log: services.logger, cacheMs: 1 });
    await expect(service.search("Pune")).rejects.toMatchObject({ status: 503 });
  });

  it("reports an upstream failure as unavailable and logs the cause", async () => {
    const { service, logs } = setup(vi.fn().mockRejectedValue(new Error("boom")));
    const err = await service.search("Pune").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).message).not.toContain("boom");
    expect(logs().some((l) => l.msg === "geocoder failed" || String(l.message ?? l.msg).includes("geocoder failed"))).toBe(true);
  });

  it("survives a cache outage", async () => {
    const { services } = testServices();
    const broken = { get: vi.fn().mockRejectedValue(new Error("down")), set: vi.fn().mockRejectedValue(new Error("down")) };
    const service = new GeocodingService({
      provider: { search: vi.fn().mockResolvedValue([pune]) },
      cache: broken,
      log: services.logger,
      cacheMs: 1,
    });
    expect(await service.search("Pune")).toEqual([pune]);
  });
});
