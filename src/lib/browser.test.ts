// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jsonResponse, stubFetch } from "@/testing/dom";
import { apiErrorMessage, createShareLink, track, trackingOptedOut } from "./clientApi";
import { downscaleToJpegBase64 } from "./imageResize";
import { profileFixture, interventionsFixture } from "@/server/testing";

const set = (name: string, value: unknown) => Object.defineProperty(navigator, name, { configurable: true, value });

beforeEach(() => {
  set("globalPrivacyControl", undefined);
  set("doNotTrack", null);
  set("sendBeacon", undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("apiErrorMessage", () => {
  it("reads the error envelope and falls back when it is missing or unreadable", async () => {
    expect(await apiErrorMessage(jsonResponse({ error: { message: "Nope." } }, 400), "x")).toBe("Nope.");
    expect(await apiErrorMessage(jsonResponse({}, 400), "x")).toBe("x");
    expect(await apiErrorMessage(new Response("<html>", { status: 502 }), "x")).toBe("x");
  });
});

describe("createShareLink", () => {
  const input = { scenarioName: "Delhi", hourly: Array(24).fill(1), profile: profileFixture, interventions: interventionsFixture };
  it("returns the link", async () => {
    stubFetch({ "/api/receipts": () => jsonResponse({ id: "a", url: "u", expiresAt: 1 }, 201) });
    expect(await createShareLink(input)).toEqual({ id: "a", url: "u", expiresAt: 1 });
  });
  it("throws the server's message on failure", async () => {
    stubFetch({ "/api/receipts": () => jsonResponse({}, 503) });
    await expect(createShareLink(input)).rejects.toThrow("Could not create a share link. Please try again.");
  });
});

describe("analytics privacy", () => {
  const event = { event: "room_scan_completed", props: { source: "preset" } } as const;

  it("sends nothing when the visitor has Global Privacy Control or Do Not Track on", () => {
    const calls = stubFetch({});
    set("globalPrivacyControl", true);
    expect(trackingOptedOut()).toBe(true);
    track(event);
    set("globalPrivacyControl", undefined);
    set("doNotTrack", "1");
    track(event);
    expect(calls).toHaveLength(0);
  });

  it("prefers a beacon, and falls back to fetch when the beacon refuses", () => {
    const calls = stubFetch({});
    const beacon = vi.fn(() => true);
    set("sendBeacon", beacon);
    track(event);
    expect(beacon).toHaveBeenCalledWith("/api/events", expect.any(Blob));
    expect(calls).toHaveLength(0);
    beacon.mockReturnValue(false);
    track(event);
    expect(calls[0].url).toBe("/api/events");
    expect(calls[0].body).toEqual(event);
  });

  it("never lets an analytics failure reach the page", async () => {
    set("sendBeacon", () => {
      throw new Error("blocked");
    });
    expect(() => track(event)).not.toThrow();
    set("sendBeacon", undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new Error("offline"))),
    );
    expect(() => track(event)).not.toThrow();
    await new Promise((r) => setTimeout(r, 0));
  });

  it("treats a place with no navigator as opted out", () => {
    vi.stubGlobal("navigator", undefined);
    expect(trackingOptedOut()).toBe(true);
  });
});

describe("downscaleToJpegBase64", () => {
  const draw = vi.fn();
  const close = vi.fn();
  const setup = (width: number, height: number, context: unknown = { drawImage: draw }) => {
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width, height, close })),
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/jpeg;base64,QUJD");
  };

  it("shrinks a large photo to the longest edge, keeping its shape, and returns only the base64", async () => {
    setup(4000, 2000);
    expect(await downscaleToJpegBase64(new File(["x"], "a.jpg"))).toBe("QUJD");
    expect(draw).toHaveBeenLastCalledWith(expect.anything(), 0, 0, 1024, 512);
    expect(close).toHaveBeenCalled();
  });
  it("never enlarges a small photo", async () => {
    setup(300, 200);
    await downscaleToJpegBase64(new File(["x"], "a.jpg"));
    expect(draw).toHaveBeenLastCalledWith(expect.anything(), 0, 0, 300, 200);
  });
  it("fails clearly when the browser has no canvas", async () => {
    setup(10, 10, null);
    await expect(downscaleToJpegBase64(new File(["x"], "a.jpg"))).rejects.toThrow("Canvas is not supported");
  });
});
