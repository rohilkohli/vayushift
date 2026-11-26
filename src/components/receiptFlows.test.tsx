// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

type User = ReturnType<typeof userEvent.setup>;

/** Switches on the metro commute (so there is something to explain), then opens the receipt. */
async function openReceipt(user: User, switchOn = true) {
  if (switchOn) await user.click(screen.getByRole("switch", { name: new RegExp(en.commuteTitle.replace("+", "\\+")) }));
  await user.click(screen.getAllByRole("button", { name: en.viewReceipt })[0]);
  return within(document.querySelector("dialog") as HTMLElement);
}

describe("receipt explanation", () => {
  it("swaps in the Gemini explanation and says that it is Gemini's", async () => {
    const calls = stubFetch({ "/api/explain": () => jsonResponse({ text: "Gemini says: well done.", source: "gemini" }) });
    const user = userEvent.setup();
    render(<App />);
    const dialog = await openReceipt(user);
    await waitFor(() => expect(dialog.getByText("Gemini says: well done.")).toBeDefined());
    expect(dialog.getByText(en.srcGemini)).toBeDefined();
    const sent = calls.find((c) => c.url === "/api/explain")!.body as Record<string, unknown>;
    expect(Object.keys(sent).sort()).toEqual(["hourly", "interventions", "profile"]); // inputs only, never computed numbers
  });

  it("keeps the template when the server fails, and says it is a template", async () => {
    stubFetch({ "/api/explain": () => jsonResponse({}, 500) });
    const user = userEvent.setup();
    render(<App />);
    const dialog = await openReceipt(user);
    await waitFor(() => expect(dialog.queryByText(en.writing)).toBeNull());
    expect(dialog.getByText(en.srcTemplate)).toBeDefined();
    expect(dialog.getByText(/cigarette-equivalents/i, { selector: "p[aria-live]" })).toBeDefined();
  });

  it("shows the Hindi template in Hindi and does not call Gemini", async () => {
    resetBrowserState("/?hour=12&lang=hi");
    const calls = stubFetch({});
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(document.documentElement.lang).toBe("hi"));
    await user.click(screen.getByRole("switch", { name: new RegExp(hi.commuteTitle.replace("+", "\\+")) }));
    await user.click(screen.getAllByRole("button", { name: hi.viewReceipt })[0]);
    const text = document.querySelector("dialog p[aria-live]")?.textContent ?? "";
    expect(text).toMatch(/[ऀ-ॿ]/);
    expect(calls.some((c) => c.url === "/api/explain")).toBe(false);
  });

  it("invites the visitor back to the routines when nothing is switched on", async () => {
    stubFetch({});
    const user = userEvent.setup();
    render(<App />);
    const dialog = await openReceipt(user, false);
    expect(dialog.getByText(en.emptyTitle)).toBeDefined();
    await user.click(dialog.getByRole("button", { name: en.backToRoutines }));
    expect(document.querySelector("dialog")?.hasAttribute("open")).toBe(false);
  });

  it("lists each action's contribution and the published sources", async () => {
    stubFetch({ "/api/explain": () => jsonResponse({ text: "ok", source: "template" }) });
    const user = userEvent.setup();
    render(<App />);
    const dialog = await openReceipt(user);
    expect(dialog.getByRole("rowheader", { name: "Commute mode" })).toBeDefined();
    expect(dialog.getAllByRole("link").length).toBeGreaterThan(2);
  });
});

describe("receipt sharing", () => {
  const explain = { "/api/explain": () => jsonResponse({ text: "ok", source: "template" }) };

  it("copies the receipt text, and reports a refused clipboard", async () => {
    stubFetch(explain);
    const user = userEvent.setup();
    render(<App />);
    const dialog = await openReceipt(user);
    const copied = stubClipboard();
    await user.click(dialog.getByRole("button", { name: en.copyReceipt }));
    expect(copied[0]).toContain("VayuShift");
    expect(dialog.getByText(en.receiptCopied)).toBeDefined();
    stubClipboard(true);
    await user.click(dialog.getByRole("button", { name: en.copyReceipt }));
    expect(dialog.getByText(en.receiptCopyFailed)).toBeDefined();
  });

  it("creates a share link from inputs only and copies it", async () => {
    const calls = stubFetch({
      ...explain,
      "/api/receipts": () => jsonResponse({ id: "Ab3dEf9hIj", url: "https://x.test/r/Ab3dEf9hIj", expiresAt: 1 }, 201),
    });
    const user = userEvent.setup();
    render(<App />);
    const dialog = await openReceipt(user);
    const copied = stubClipboard();
    await user.click(dialog.getByRole("button", { name: en.copyLink }));
    await waitFor(() => expect(dialog.getByText(en.linkCopied)).toBeDefined());
    expect(copied).toEqual(["https://x.test/r/Ab3dEf9hIj"]);
    const sent = calls.find((c) => c.url === "/api/receipts")!.body as Record<string, unknown>;
    expect(Object.keys(sent).sort()).toEqual(["hourly", "interventions", "profile", "scenarioName"]);
  });

  it("shows the server's reason when a link cannot be made", async () => {
    stubFetch({
      ...explain,
      "/api/receipts": () => jsonResponse({ error: { message: "Too many requests. Please try again shortly." } }, 429),
    });
    const user = userEvent.setup();
    render(<App />);
    const dialog = await openReceipt(user);
    await user.click(dialog.getByRole("button", { name: en.copyLink }));
    await waitFor(() => expect(dialog.getByText("Too many requests. Please try again shortly.")).toBeDefined());
  });
});
