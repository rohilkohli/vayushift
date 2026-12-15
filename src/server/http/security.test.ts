import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setServicesForTests } from "../container";
import { get, post, testServices } from "../testing";
import { defineRoute, json } from "./handler";
import { isForeignRequest } from "./origin";
import { RateLimiter } from "./rateLimit";

describe("isForeignRequest", () => {
  const from = (headers: Record<string, string>, publicOrigin?: string) => isForeignRequest(post("/x", {}, headers), publicOrigin);

  it("lets through a non-browser client, which sends neither signal", () => expect(from({})).toBe(false));
  it("lets through the page's own requests", () => {
    expect(from({ "sec-fetch-site": "same-origin", origin: "http://app.test" })).toBe(false);
    expect(from({ "sec-fetch-site": "none" })).toBe(false);
  });
  it("refuses cross-site and sibling-subdomain requests reported by Fetch Metadata", () => {
    expect(from({ "sec-fetch-site": "cross-site" })).toBe(true);
    expect(from({ "sec-fetch-site": "same-site" })).toBe(true);
  });
  it("refuses a foreign Origin from a browser that sends no Fetch Metadata", () => {
    expect(from({ origin: "https://evil.example" })).toBe(true);
    expect(from({ origin: "http://app.test.evil.example" })).toBe(true);
    expect(from({ origin: "http://app.test:8443" })).toBe(true);
  });
  it("refuses an opaque or unreadable Origin", () => {
    expect(from({ origin: "null" })).toBe(true);
    expect(from({ origin: "not a url" })).toBe(true);
  });
  it("accepts the Host header's origin and the configured public origin", () => {
    expect(from({ origin: "https://vayu.run.app", host: "vayu.run.app" })).toBe(false);
    expect(from({ origin: "https://vayu.example" }, "https://vayu.example")).toBe(false);
  });
  it("ignores a forged X-Forwarded-Host", () => {
    expect(from({ origin: "https://evil.example", "x-forwarded-host": "evil.example" })).toBe(true);
  });
});

describe("daily limit", () => {
  beforeEach(() => setServicesForTests(testServices().services));
  afterEach(() => setServicesForTests(undefined));

  const costly = defineRoute({ name: "t-costly", rateLimit: { limit: 100, windowMs: 60_000 }, dailyLimit: 3 }, async () => json({}));

  it("caps one client's calls per day, below the per-minute limit, with Retry-After", async () => {
    for (let i = 0; i < 3; i++) expect((await costly(get("/x"))).status).toBe(200);
    const res = await costly(get("/x"));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(60);
  });
  it("does not let one client's day use up another's", async () => {
    for (let i = 0; i < 4; i++) await costly(get("/x"));
    expect((await costly(get("/x", { "x-forwarded-for": "198.51.100.99" }))).status).toBe(200);
  });
});

describe("RateLimiter memory cap", () => {
  it("never remembers more addresses than its cap, even when every window is still open", () => {
    const limiter = new RateLimiter({ limit: 1, windowMs: 60_000 }, 3);
    for (let i = 0; i < 50; i++) limiter.check(`client-${i}`, 1000);
    expect(limiter.size).toBe(3);
  });
  it("makes room by dropping expired windows first", () => {
    const limiter = new RateLimiter({ limit: 1, windowMs: 100 }, 2);
    limiter.check("a", 0);
    limiter.check("b", 0);
    limiter.check("c", 500);
    expect(limiter.size).toBe(1);
  });
});

/**
 * A convention enforced by reading the route files: a new route cannot be added without its protections.
 * Every handler goes through defineRoute; every one that writes data or spends paid quota refuses foreign
 * origins and is limited per minute; the expensive or storing ones are also limited per day.
 */
describe("every API route declares its protections", () => {
  const apiDir = path.resolve(__dirname, "../../app/api");
  const routes = readdirSync(apiDir, { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith("route.ts"))
    .map((f) => ({ name: path.dirname(f).replaceAll("\\", "/"), source: readFileSync(path.join(apiDir, f), "utf8") }));

  const SENSITIVE = ["air-quality", "analyze-room", "events", "explain", "geocode", "receipts"];
  const DAILY = ["analyze-room", "explain", "geocode", "receipts"];

  it("covers every route file", () => {
    expect(routes.map((r) => r.name).sort()).toEqual([
      "air-quality",
      "analyze-room",
      "events",
      "explain",
      "geocode",
      "healthz",
      "readyz",
      "receipts",
      "receipts/[id]",
    ]);
  });
  it("wraps every handler in defineRoute", () => {
    for (const r of routes) expect(r.source, r.name).toMatch(/export const (GET|POST) = defineRoute\(/);
  });
  it("any route that handles POST is on the sensitive list", () => {
    for (const r of routes.filter((x) => /export const POST/.test(x.source))) expect(SENSITIVE, r.name).toContain(r.name);
  });
  it("sensitive routes refuse foreign origins and are rate limited", () => {
    for (const r of routes.filter((x) => SENSITIVE.includes(x.name))) {
      expect(r.source, r.name).toContain("sameOriginOnly: true");
      expect(r.source, r.name).toContain("rateLimit:");
    }
  });
  it("routes that cost money or store data also have a daily limit per client", () => {
    for (const r of routes.filter((x) => DAILY.includes(x.name))) expect(r.source, r.name).toContain("dailyLimit:");
  });
  it("every POST body is read through the size-capped reader", () => {
    for (const r of routes.filter((x) => /export const POST/.test(x.source))) {
      expect(r.source, r.name).toContain("readJson(req,");
      expect(r.source, r.name).not.toMatch(/req\.(json|text|arrayBuffer|formData)\(/);
    }
  });
});
