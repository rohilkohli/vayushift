// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { buildDiurnalCurve } from "@/lib/airQualityPresets";
import { en } from "@/lib/i18n/en";
import { hi } from "@/lib/i18n/hi";
import { installBrowserStubs, jsonResponse, resetBrowserState, stubFetch } from "@/testing/dom";
import { App } from "./App";

beforeAll(installBrowserStubs);
beforeEach(() => resetBrowserState());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const LAGOS = { name: "Lagos", region: "Lagos, Nigeria", lat: 6.454, lng: 3.395 };
const liveReply = () =>
  jsonResponse({
    mode: "live",
    scenario: {
      id: "live",
      name: "Your location",
      area: "Live forecast",
      lat: LAGOS.lat,
      lng: LAGOS.lng,
      hourly: buildDiurnalCurve(120),
      source: "live",
      timezone: "Africa/Lagos",
      fetchedAt: Date.UTC(2026, 10, 20, 8, 35),
      provider: "Google Air Quality API",
    },
  });

const openSearch = async (user: ReturnType<typeof userEvent.setup>, text: typeof en | typeof hi = en) => {
  await user.click(screen.getByRole("button", { name: text.searchPlace }));
  return within(await screen.findByRole("dialog", { name: text.searchTitle }));
};

describe("search any place", () => {
  it("finds a place by name, loads its forecast and shows its name, source time and local zone", async () => {
    const calls = stubFetch({
      "/api/geocode": () => jsonResponse({ results: [LAGOS, { ...LAGOS, region: "Faro, Portugal", lat: 37.1, lng: -8.6 }] }),
      "/api/air-quality": liveReply,
    });
    const user = userEvent.setup();
    render(<App />);
    const dialog = await openSearch(user);
    await user.type(dialog.getByRole("textbox", { name: en.searchLabel }), "Lagos");
    await user.click(dialog.getByRole("button", { name: en.searchButton }));
    expect(await dialog.findByText(en.searchFound(2))).toBeDefined();
    await user.click(dialog.getByRole("button", { name: /Lagos, Nigeria/ }));

    await waitFor(() => expect(screen.getByText(en.cityLive("Lagos"))).toBeDefined());
    expect(calls.find((c) => c.url.startsWith("/api/geocode"))?.url).toContain("q=Lagos");
    const aq = new URL(calls.find((c) => c.url.startsWith("/api/air-quality"))!.url, "http://x").searchParams;
    expect(aq.get("lat")).toBe("6.454");
    expect(aq.get("lng")).toBe("3.395");
    // 08:35 UTC is 09:35 in Lagos, and the label says so rather than claiming India's time.
    expect(screen.getByText(/updated 09:35/)).toBeDefined();
    expect(screen.queryByText(/updated 14:05 IST/)).toBeNull();
  });

  it("accepts typed coordinates without calling the geocoder", async () => {
    const calls = stubFetch({ "/api/air-quality": liveReply });
    const user = userEvent.setup();
    render(<App />);
    const dialog = await openSearch(user);
    await user.type(dialog.getByRole("textbox", { name: en.searchLabel }), "6.45, 3.39{Enter}");
    await waitFor(() => expect(screen.getByText(en.cityLive("6.45, 3.39"))).toBeDefined());
    expect(calls.some((c) => c.url.startsWith("/api/geocode"))).toBe(false);
  });

  it("says so when nothing matches, when the query is too short, and when search is unavailable", async () => {
    let reply: () => Response = () => jsonResponse({ results: [] });
    stubFetch({ "/api/geocode": () => reply() });
    const user = userEvent.setup();
    render(<App />);
    const dialog = await openSearch(user);
    const input = dialog.getByRole("textbox", { name: en.searchLabel });

    await user.type(input, "a{Enter}");
    expect(dialog.getByText(en.searchTooShort)).toBeDefined();

    await user.clear(input);
    await user.type(input, "Nowhereville{Enter}");
    expect(await dialog.findByText(en.searchNone)).toBeDefined();

    reply = () => jsonResponse({ error: { message: "x" } }, 503);
    await user.clear(input);
    await user.type(input, "Lagos{Enter}");
    expect(await dialog.findByText(en.searchUnavailable)).toBeDefined();
  });

  it("is available in Hindi, and the dialog has no accessibility violations", async () => {
    stubFetch({ "/api/geocode": () => jsonResponse({ results: [LAGOS] }) });
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.switchLanguage }));
    const dialog = await openSearch(user, hi);
    expect(dialog.getByRole("textbox", { name: hi.searchLabel })).toBeDefined();
    const node = screen.getByRole("dialog", { name: hi.searchTitle });
    const result = await axe.run(node, { rules: { "color-contrast": { enabled: false } } });
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});
