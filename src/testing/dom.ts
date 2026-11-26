/** Shared setup for tests that render components in jsdom. Not imported by application code. */
import { vi } from "vitest";

/** jsdom lacks these browser features; the app uses them. */
export function installBrowserStubs(): void {
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  window.HTMLElement.prototype.scrollIntoView ??= () => {};
  window.HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  window.HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
}

export const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export interface Call {
  url: string;
  body: unknown;
}

type Reply = () => Response | Promise<Response>;

/** Replaces fetch with a table of replies by path prefix, and records every call. Unknown paths answer 204. */
export function stubFetch(routes: Record<string, Reply>): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined });
      const match = Object.keys(routes).find((prefix) => url.startsWith(prefix));
      return match ? routes[match]() : new Response(null, { status: 204 });
    }),
  );
  return calls;
}

/** A clipboard that records what was copied, or refuses. */
export function stubClipboard(fails = false): string[] {
  const copied: string[] = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: async (text: string) => {
        if (fails) throw new Error("denied");
        copied.push(text);
      },
    },
  });
  return copied;
}

export function resetBrowserState(url = "/?hour=12"): void {
  window.history.replaceState(null, "", url);
  try {
    localStorage.clear();
  } catch {
    /* storage may be blocked */
  }
  const root = document.documentElement;
  root.lang = "en";
  delete root.dataset.contrast;
  delete root.dataset.motion;
}
