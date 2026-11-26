// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, renderHook, waitFor } from "@testing-library/react";
import { installBrowserStubs } from "@/testing/dom";
import { useLiquidGlass } from "./useLiquidGlass";
import { useLivingSky } from "./useLivingSky";

beforeAll(installBrowserStubs);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

const media = (matching: string) =>
  vi.spyOn(window, "matchMedia").mockImplementation((q) => ({ matches: q.includes(matching) }) as MediaQueryList);
const variable = (name: string) => document.documentElement.style.getPropertyValue(name);

describe("useLivingSky", () => {
  type Props = { hour: number | null };
  const sky = (hour: number | null) => renderHook((p: Props) => useLivingSky(p.hour, null), { initialProps: { hour } });

  it("does nothing until the hour is known", () => {
    sky(null);
    expect(variable("--s0")).toBe("");
  });

  it("paints the first hour at once, then glides to the next one", async () => {
    media("never");
    const { rerender, unmount } = sky(12);
    const noon = variable("--sun-x");
    expect(noon).not.toBe("");
    rerender({ hour: 15 });
    rerender({ hour: 16 }); // a second change while the animation is running just moves the target
    expect(document.documentElement.dataset.raf).toBe("true");
    await waitFor(() => expect(variable("--sun-x")).not.toBe(noon));
    unmount();
    expect(variable("--sun-x")).toBe("");
    expect(document.documentElement.dataset.raf).toBeUndefined();
  });

  it("jumps straight there for people who ask for reduced motion", () => {
    media("prefers-reduced-motion");
    const { rerender } = sky(12);
    const noon = variable("--s0");
    rerender({ hour: 0 });
    expect(variable("--s0")).not.toBe(noon);
    expect(document.documentElement.dataset.sky).toBe("night");
    expect(document.documentElement.dataset.raf).toBeUndefined();
  });

  it("applies a forced theme", () => {
    media("never");
    const { rerender } = renderHook((p: { theme: "day" | "night" | null }) => useLivingSky(12, p.theme), {
      initialProps: { theme: null as "day" | "night" | null },
    });
    rerender({ theme: "night" });
    expect(document.documentElement.dataset.sky).toBe("night");
  });
});

describe("useLiquidGlass", () => {
  const chromium = () => {
    Object.defineProperty(navigator, "userAgentData", { configurable: true, value: { brands: [{ brand: "Chromium" }] } });
    vi.stubGlobal("CSS", { supports: () => true });
  };

  it("moves the highlight under the pointer on glass, ignores other elements, and cleans up", async () => {
    chromium();
    media("never");
    document.body.innerHTML = '<div class="liquid" id="g"><span id="in">x</span></div><p id="out">y</p>';
    const { unmount } = renderHook(() => useLiquidGlass());
    expect(document.documentElement.dataset.liquid).toBe("on");
    const glass = document.getElementById("g") as HTMLElement;
    fireEvent.pointerMove(document.getElementById("out") as HTMLElement, { clientX: 1, clientY: 1 });
    fireEvent.pointerMove(document.getElementById("in") as HTMLElement, { clientX: 10, clientY: 20 });
    fireEvent.pointerMove(document.getElementById("in") as HTMLElement, { clientX: 30, clientY: 40 });
    await waitFor(() => expect(glass.style.getPropertyValue("--mx")).toBe("30px"));
    unmount();
    expect(document.documentElement.dataset.liquid).toBeUndefined();
  });

  it("adds no hover highlight on a touch screen", () => {
    chromium();
    media("pointer: coarse");
    const add = vi.spyOn(document, "addEventListener");
    renderHook(() => useLiquidGlass());
    expect(add.mock.calls.some(([type]) => type === "pointermove")).toBe(false);
  });
});
