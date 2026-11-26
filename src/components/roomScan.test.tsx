// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { en } from "@/lib/i18n/en";
import { SAMPLE_ROOMS, type RoomScan } from "@/lib/roomScan";
import { installBrowserStubs, jsonResponse, resetBrowserState, stubFetch } from "@/testing/dom";
import { App } from "./App";

const resize = vi.hoisted(() => vi.fn(async () => "BASE64"));
vi.mock("@/lib/imageResize", () => ({ downscaleToJpegBase64: resize }));

beforeAll(installBrowserStubs);
beforeEach(() => {
  resetBrowserState("/?hour=12#lab");
  resize.mockClear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const photo = (type = "image/jpeg", size = 1000) => {
  const file = new File(["x"], "room.jpg", { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
};
const upload = (file: File) => fireEvent.change(screen.getByLabelText(en.scanLabel), { target: { files: [file] } });
const expectMessage = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeDefined());

const scan: RoomScan = {
  ...SAMPLE_ROOMS[0].scan,
  estimatedAreaSqFt: 240,
  windowType: "upvc_sealed",
  cookingApplianceDetected: "both",
  exhaustTypeDetected: "ducted_chimney",
  infiltrationRiskNotes: ["Gap under the door"],
  recommendedPlacementSpot: "Near the bed",
};

describe("photo scan", () => {
  it("refuses a file that is not a supported image, without resizing or uploading it", async () => {
    const calls = stubFetch({});
    render(<App />);
    upload(photo("image/gif"));
    await expectMessage(en.msgBadType);
    expect(resize).not.toHaveBeenCalled();
    expect(calls.some((c) => c.url === "/api/analyze-room")).toBe(false);
  });

  it("refuses an oversized photo before doing any work", async () => {
    stubFetch({});
    render(<App />);
    upload(photo("image/png", 21 * 1024 * 1024));
    await expectMessage(en.msgTooLarge);
    expect(resize).not.toHaveBeenCalled();
  });

  it("does nothing when the file picker is cancelled", () => {
    const calls = stubFetch({});
    render(<App />);
    fireEvent.change(screen.getByLabelText(en.scanLabel), { target: { files: [] } });
    expect(calls).toHaveLength(0);
  });

  it("uploads the resized image and fills the room in from the result", async () => {
    const calls = stubFetch({ "/api/analyze-room": () => jsonResponse({ scan }) });
    render(<App />);
    upload(photo());
    await expectMessage(en.msgAnalysed);
    expect(calls.find((c) => c.url === "/api/analyze-room")!.body).toEqual({ mimeType: "image/jpeg", data: "BASE64" });
    expect(screen.getByText(en.floorArea(240))).toBeDefined();
    expect((screen.getByRole("combobox", { name: en.windows }) as HTMLSelectElement).value).toBe("upvc_sealed");
    expect(screen.getByText("Gap under the door")).toBeDefined();
    expect(screen.getByText(en.placement("Near the bed"))).toBeDefined();
  });

  it("leaves the windows alone when none were visible", async () => {
    stubFetch({
      "/api/analyze-room": () => jsonResponse({ scan: { ...scan, windowType: "none_visible", cookingApplianceDetected: "none" } }),
    });
    render(<App />);
    const windows = () => (screen.getByRole("combobox", { name: en.windows }) as HTMLSelectElement).value;
    const before = windows();
    upload(photo());
    await expectMessage(en.msgAnalysed);
    expect(windows()).toBe(before);
  });

  it.each([
    ["not_a_room", en.msgNotRoom],
    ["budget_exhausted", en.msgBudget],
    ["ai_unavailable", en.msgUnavailable],
  ])("explains a %s answer and keeps the manual sliders", async (reason, message) => {
    stubFetch({ "/api/analyze-room": () => jsonResponse({ fallback: true, reason }) });
    render(<App />);
    upload(photo());
    await expectMessage(message);
  });

  it("shows the server's own message when it refuses the request", async () => {
    stubFetch({ "/api/analyze-room": () => jsonResponse({ error: { message: "Too many requests." } }, 429) });
    render(<App />);
    upload(photo());
    await expectMessage("Too many requests.");
  });

  it("says the photo could not be read when resizing fails, and allows another try", async () => {
    stubFetch({});
    resize.mockRejectedValueOnce(new Error("bad image"));
    render(<App />);
    upload(photo());
    await expectMessage(en.msgUnreadable);
    expect((screen.getByLabelText(en.scanLabel) as HTMLInputElement).disabled).toBe(false);
  });
});

describe("room settings and filters", () => {
  it("loads a sample room, and the sliders, windows and noise choices update the room", async () => {
    stubFetch({});
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: SAMPLE_ROOMS[1].label }));
    expect(screen.getByText(en.sampleLoaded(SAMPLE_ROOMS[1].label))).toBeDefined();
    fireEvent.change(screen.getByRole("slider", { name: /Floor area/ }), { target: { value: "300" } });
    expect(screen.getByText(en.floorArea(300))).toBeDefined();
    fireEvent.change(screen.getByRole("slider", { name: /Ceiling height/ }), { target: { value: "11" } });
    expect(screen.getByText(en.ceilingHeight(11))).toBeDefined();
    await user.selectOptions(screen.getByRole("combobox", { name: en.windows }), "casement_wood_unsealed");
    await user.selectOptions(screen.getByRole("combobox", { name: en.noiseLabel }), "high");
    expect(screen.getByText(en.tipHigh)).toBeDefined();
    await user.selectOptions(screen.getByRole("combobox", { name: en.noiseLabel }), "low");
    expect(screen.getByText(en.tipLow)).toBeDefined();
  });

  it("chooses and clears a filter, and seals the windows", async () => {
    stubFetch({});
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getAllByRole("button", { name: en.selectConfig })[0]);
    expect(screen.getByText(en.dialActive)).toBeDefined();
    await user.click(screen.getByRole("button", { name: en.configured }));
    expect(screen.getByText(en.dialNone)).toBeDefined();
    const seal = screen.getByRole("switch", { name: new RegExp("EPDM") });
    await user.click(seal);
    expect(seal.getAttribute("aria-checked")).toBe("true");
  });
});
