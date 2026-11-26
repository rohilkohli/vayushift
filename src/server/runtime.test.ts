import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { register } from "../instrumentation";
import { createFirestoreStorage } from "./adapters/firestore";
import { loadConfig } from "./config";
import { createServices, getServices, setServicesForTests } from "./container";
import { testServices } from "./testing";

const read = vi.hoisted(() => vi.fn());
vi.mock("./adapters/firestore/client", () => ({
  FirestoreHandle: class {
    async db() {
      return { collection: () => ({ doc: () => ({ get: read }) }) };
    }
  },
}));

const firestoreConfig = () => loadConfig({ NODE_ENV: "test", STORAGE_BACKEND: "firestore", GOOGLE_CLOUD_PROJECT: "p" });

describe("Firestore storage readiness", () => {
  afterEach(() => vi.useRealTimers());
  const storage = () => createFirestoreStorage(firestoreConfig(), testServices().services.logger);

  it("is ready when the health document can be read", async () => {
    read.mockResolvedValue({ exists: false });
    await expect(storage().ping()).resolves.toBeUndefined();
  });
  it("reports a read failure", async () => {
    read.mockRejectedValue(new Error("permission denied"));
    await expect(storage().ping()).rejects.toThrow("permission denied");
  });
  it("gives up when Firestore does not answer", async () => {
    vi.useFakeTimers();
    read.mockReturnValue(new Promise(() => undefined));
    const pending = expect(storage().ping()).rejects.toThrow("Firestore ping timed out");
    await vi.advanceTimersByTimeAsync(2500);
    await pending;
  });
});

describe("composition root", () => {
  afterEach(() => setServicesForTests(undefined));

  it("chooses Firestore and the real upstreams from configuration, without exposing keys", () => {
    const services = createServices(
      loadConfig({
        NODE_ENV: "test",
        STORAGE_BACKEND: "firestore",
        GOOGLE_CLOUD_PROJECT: "p",
        GEMINI_API_KEY: "g",
        GOOGLE_MAPS_API_KEY: "m",
      }),
    );
    expect(services.storage.kind).toBe("firestore");
    expect(services.upstreams).toEqual({ airQuality: true, gemini: true });
  });
  it("falls back to memory storage and no upstreams without keys", () => {
    const services = createServices(loadConfig({ NODE_ENV: "test" }));
    expect(services.storage.kind).toBe("memory");
    expect(services.upstreams).toEqual({ airQuality: false, gemini: false });
  });
  it("builds one container per process", () => {
    setServicesForTests(undefined);
    expect(getServices()).toBe(getServices());
  });
});

describe("start-up checks (instrumentation)", () => {
  const lines: Array<Record<string, unknown>> = [];
  beforeEach(() => {
    lines.length = 0;
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      lines.push(JSON.parse(String(chunk)));
      return true;
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("does nothing outside the Node runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");
    await register();
    expect(lines).toHaveLength(0);
  });

  it("warns in production about a missing public origin and project, then reports what is configured", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PUBLIC_ORIGIN", "");
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", "");
    vi.stubEnv("GEMINI_API_KEY", "secret-value");
    await register();
    expect(lines.map((l) => l.severity)).toEqual(["WARNING", "WARNING", "INFO"]);
    expect(JSON.stringify(lines)).not.toContain("secret-value");
  });

  it("stops a production server with a bad configuration", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STORAGE_BACKEND", "carrier-pigeon");
    const exit = vi.spyOn(process, "exit").mockImplementation(() => undefined as never);
    await register();
    expect(lines.at(-1)).toMatchObject({ severity: "CRITICAL", message: "invalid configuration" });
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("keeps a development server running so the configuration can be fixed", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("STORAGE_BACKEND", "carrier-pigeon");
    const exit = vi.spyOn(process, "exit").mockImplementation(() => undefined as never);
    await register();
    expect(lines.at(-1)).toMatchObject({ severity: "CRITICAL" });
    expect(exit).not.toHaveBeenCalled();
  });
});
