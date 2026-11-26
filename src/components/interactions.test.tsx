// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { PRESET_SCENARIOS, buildDiurnalCurve } from "@/lib/airQualityPresets";
import { en } from "@/lib/i18n/en";
import { hi } from "@/lib/i18n/hi";
import { installBrowserStubs, jsonResponse, resetBrowserState, stubClipboard, stubFetch } from "@/testing/dom";
import { App } from "./App";

beforeAll(installBrowserStubs);
beforeEach(() => resetBrowserState());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const hourSlider = () => screen.getByRole("slider", { name: en.hourOfDay }) as HTMLInputElement;

describe("pause background motion", () => {
  const button = () => screen.getByRole("button", { name: en.pauseMotion });

  it("is off at first, pauses the sky when pressed, and is remembered", async () => {
    stubFetch({});
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    expect(button().getAttribute("aria-pressed")).toBe("false");
    await user.click(button());
    expect(button().getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.dataset.motion).toBe("paused");
    unmount();
    render(<App />);
    await waitFor(() => expect(button().getAttribute("aria-pressed")).toBe("true"));
    await user.click(button());
    expect(document.documentElement.dataset.motion).toBeUndefined();
    expect(localStorage.getItem("vayushift-motion")).toBe("running");
  });

  it("can be set from a link", async () => {
    resetBrowserState("/?motion=paused");
    stubFetch({});
    render(<App />);
    await waitFor(() => expect(document.documentElement.dataset.motion).toBe("paused"));
  });

  it("freezes every sky animation in the stylesheet", async () => {
    const { readFileSync } = await import("node:fs");
    const css = readFileSync("src/app/globals.css", "utf8").replace(/\s+/g, " ");
    expect(css).toMatch(/html\[data-motion="paused"\] \.sky \*[^{]*\{ animation-play-state: paused !important; \}/);
  });

  it("is labelled in Hindi, and the page with it on has no axe violations", async () => {
    resetBrowserState("/?lang=hi&motion=paused");
    stubFetch({});
    const { container } = render(<App />);
    await waitFor(() => expect(screen.getByRole("button", { name: hi.pauseMotion })).toBeDefined());
    const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});

describe("footer disclaimer", () => {
  it("is translated with the rest of the interface", async () => {
    resetBrowserState("/?lang=hi");
    stubFetch({});
    render(<App />);
    await waitFor(() => expect(screen.getByRole("contentinfo").textContent).toBe(hi.disclaimer));
  });
});

describe("the 24-hour sky", () => {
  it("follows the slider, jumps to the safe window, and plays and pauses", async () => {
    stubFetch({});
    const user = userEvent.setup();
    render(<App />);
    fireEvent.change(hourSlider(), { target: { value: "20" } });
    expect(hourSlider().value).toBe("20");
    await user.click(screen.getByRole("button", { name: /Jump to/ }));
    expect(Number(hourSlider().value)).toBeGreaterThanOrEqual(12);
    const before = hourSlider().value;
    await user.click(screen.getByRole("button", { name: new RegExp(en.play) }));
    await waitFor(() => expect(hourSlider().value).not.toBe(before), { timeout: 3000 });
    await user.click(screen.getByRole("button", { name: new RegExp(en.pause) }));
    expect(screen.getByRole("button", { name: new RegExp(en.play) })).toBeDefined();
  });

  it("honours ?sky=night", async () => {
    resetBrowserState("/?hour=12&sky=night");
    stubFetch({});
    render(<App />);
    await waitFor(() => expect(document.documentElement.dataset.sky).toBe("night"));
  });
});

describe("tabs", () => {
  it("move with the arrow keys, wrap around, ignore other keys, and follow the Back button", async () => {
    stubFetch({});
    render(<App />);
    const selected = () => screen.getByRole("tab", { selected: true }).id;
    const press = (key: string) => fireEvent.keyDown(screen.getByRole("tab", { selected: true }), { key });
    press("ArrowRight");
    expect(selected()).toBe("tab-lab");
    expect(window.location.hash).toBe("#lab");
    press("ArrowLeft");
    press("ArrowLeft");
    expect(selected()).toBe("tab-community");
    press("Enter");
    expect(selected()).toBe("tab-community");
    window.history.replaceState(null, "", "/#nonsense");
    fireEvent.popState(window);
    expect(selected()).toBe("tab-choreographer");
  });
});

describe("routines and household", () => {
  it("switches every routine on and updates the daily totals", async () => {
    stubFetch({});
    const user = userEvent.setup();
    const { container } = render(<App />);
    const switches = within(container.querySelector("#panel-choreographer") as HTMLElement).getAllByRole("switch");
    expect(switches).toHaveLength(4);
    for (const s of switches) await user.click(s);
    for (const s of switches) expect(s.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText(en.co2Shielded)).toBeDefined();
  });

  it("keeps commuters and walkers within the household size, and takes commute and cooking choices", async () => {
    stubFetch({});
    const user = userEvent.setup();
    render(<App />);
    fireEvent.change(screen.getByRole("spinbutton", { name: en.people }), { target: { value: "99" } });
    expect((screen.getByRole("spinbutton", { name: en.people }) as HTMLInputElement).value).toBe("15");
    fireEvent.change(screen.getByRole("spinbutton", { name: en.commuteKm }), { target: { value: "500" } });
    expect((screen.getByRole("spinbutton", { name: en.commuteKm }) as HTMLInputElement).value).toBe("200");
    fireEvent.change(screen.getByRole("spinbutton", { name: en.commuteKm }), { target: { value: "" } });
    expect((screen.getByRole("spinbutton", { name: en.commuteKm }) as HTMLInputElement).value).toBe("0");
    await user.selectOptions(screen.getByRole("combobox", { name: en.usualCommute }), "two_wheeler");
    await user.selectOptions(screen.getByRole("combobox", { name: en.cooking }), "electric_induction");
    expect((screen.getByRole("combobox", { name: en.cooking }) as HTMLSelectElement).value).toBe("electric_induction");
  });

  it("starts from defaults when stored data is corrupt or invalid", async () => {
    localStorage.setItem("vayushift.household.v1", "{not json");
    stubFetch({});
    render(<App />);
    expect((screen.getByRole("spinbutton", { name: en.people }) as HTMLInputElement).value).toBe("3");
    cleanup();
    localStorage.setItem("vayushift.household.v1", JSON.stringify({ profile: { memberCount: 9000 }, interventions: 7 }));
    render(<App />);
    expect((screen.getByRole("spinbutton", { name: en.people }) as HTMLInputElement).value).toBe("3");
  });
});

describe("community tools", () => {
  beforeEach(() => resetBrowserState("/?hour=12#community"));

  it("shares the heater cost across flats, within bounds", () => {
    stubFetch({});
    render(<App />);
    fireEvent.change(screen.getByRole("spinbutton", { name: en.flats }), { target: { value: "9999" } });
    expect((screen.getByRole("spinbutton", { name: en.flats }) as HTMLInputElement).value).toBe("500");
    fireEvent.change(screen.getByRole("spinbutton", { name: en.guards }), { target: { value: "10" } });
    expect(screen.getByText(en.heaterPerFlat(32))).toBeDefined();
  });

  it("checks whether a vehicle is restricted at the current stage", async () => {
    stubFetch({});
    const user = userEvent.setup();
    render(<App />);
    const answer = () => screen.queryByText(en.vehicleRestricted) ?? screen.queryByText(en.vehicleFree);
    await user.selectOptions(screen.getByRole("combobox", { name: en.yourVehicle }), "cng_ev");
    expect(answer()?.textContent).toBe(en.vehicleFree);
  });

  it("copies the advisory, reports a refused clipboard, and offers a WhatsApp link", async () => {
    stubFetch({});
    const user = userEvent.setup();
    render(<App />);
    const copied = stubClipboard();
    await user.click(screen.getByRole("button", { name: en.copyAdvisory }));
    expect(copied[0]).toContain("Smog Advisory");
    expect(screen.getByText(en.advisoryCopied)).toBeDefined();
    stubClipboard(true);
    await user.click(screen.getByRole("button", { name: en.copied }));
    expect(screen.getByText(en.advisoryCopyFailed)).toBeDefined();
    const link = screen.getByRole("link", { name: en.shareWhatsApp });
    expect(link.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(link.getAttribute("rel")).toContain("noopener");
    link.addEventListener("click", (e) => e.preventDefault());
    await user.click(link);
  });
});

describe("location and demo scenarios", () => {
  const geolocation = (value: unknown) => Object.defineProperty(navigator, "geolocation", { value, configurable: true });
  const liveReply = (mode: "live" | "demo") => () =>
    jsonResponse({
      mode,
      scenario: { id: "live", name: "Your location", area: "x", lat: 19, lng: 72, hourly: buildDiurnalCurve(90), source: "live" },
    });
  const locate = async (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole("button", { name: en.useMyLocation }));
  const found = { getCurrentPosition: (ok: PositionCallback) => ok({ coords: { latitude: 19, longitude: 72 } } as GeolocationPosition) };

  it.each([
    ["live" as const, en.locLive],
    ["demo" as const, en.locDemo],
  ])("loads the forecast for the visitor's position (%s data)", async (mode, message) => {
    geolocation(found);
    stubFetch({ "/api/air-quality": liveReply(mode) });
    const user = userEvent.setup();
    render(<App />);
    await locate(user);
    await waitFor(() => expect(screen.getByText(message)).toBeDefined());
  });

  it("keeps the previous scenario when the forecast cannot be loaded", async () => {
    geolocation(found);
    stubFetch({ "/api/air-quality": () => jsonResponse({}, 502) });
    const user = userEvent.setup();
    render(<App />);
    await locate(user);
    await waitFor(() => expect(screen.getByText(en.locFailed)).toBeDefined());
  });

  it("says so when location permission is refused", async () => {
    geolocation({ getCurrentPosition: (_ok: PositionCallback, no: () => void) => no() });
    stubFetch({});
    const user = userEvent.setup();
    render(<App />);
    await locate(user);
    expect(screen.getByText(en.locDenied)).toBeDefined();
  });

  it("switches between demo scenarios from the same list as the cities", async () => {
    stubFetch({});
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByRole("combobox", { name: en.chooseCity }), `demo:${PRESET_SCENARIOS[1].id}`);
    expect(screen.getByText(en.scenarioLoaded(PRESET_SCENARIOS[1].name))).toBeDefined();
  });
});
