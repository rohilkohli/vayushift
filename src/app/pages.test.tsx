// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { setServicesForTests } from "@/server/container";
import { hourlyFixture, interventionsFixture, profileFixture, testServices } from "@/server/testing";
import { installBrowserStubs } from "@/testing/dom";
import RootLayout, { metadata, viewport } from "./layout";
import Page from "./page";
import ReceiptNotFound from "./r/[id]/not-found";
import SharedReceiptPage, { generateMetadata } from "./r/[id]/page";

vi.mock("next/font/google", () => {
  const font = () => ({ variable: "font-var" });
  return { Fraunces: font, Geist: font, Noto_Sans_Devanagari: font, Noto_Serif_Devanagari: font };
});
vi.mock("./globals.css", () => ({}));

beforeAll(installBrowserStubs);
afterEach(() => setServicesForTests(undefined));

const toDocument = (markup: string) => new DOMParser().parseFromString(markup, "text/html");

async function storedReceipt() {
  const { services } = testServices();
  setServicesForTests(services);
  const hourly = hourlyFixture.map((pm25, hour) => ({ hour, pm25 }));
  return services.receipts.create({ scenarioName: "Anand Vihar", hourly, profile: profileFixture, interventions: interventionsFixture });
}

describe("page shell", () => {
  it("declares the language, title and a viewport that allows zooming", () => {
    const doc = toDocument(renderToStaticMarkup(<RootLayout>hi</RootLayout>));
    expect(doc.documentElement.getAttribute("lang")).toBe("en");
    expect(String(metadata.title)).toContain("VayuShift");
    expect(viewport.maximumScale).toBeUndefined();
    expect(viewport.userScalable).toBeUndefined();
  });
  it("renders the app on the home page, with one main landmark and a skip link", () => {
    const doc = toDocument(renderToStaticMarkup(<Page />));
    expect(doc.querySelectorAll("main")).toHaveLength(1);
    expect(doc.querySelector("a.skip-link")?.getAttribute("href")).toBe("#main");
  });
});

describe("shared receipt page", () => {
  const params = (id: string) => ({ params: Promise.resolve({ id }) });

  it("shows the stored figures in labelled tables, and keeps the link out of search engines", async () => {
    const r = await storedReceipt();
    const doc = toDocument(renderToStaticMarkup(await SharedReceiptPage(params(r.id))));
    expect(doc.querySelector("h1")?.textContent).toContain("receipt");
    expect(doc.body.textContent).toContain(`${r.receipt.avoidedCigarettesHouseholdDay} cig-eq`);
    expect(doc.querySelector("table caption")?.textContent).toBe("Contribution of each action");
    expect(doc.querySelectorAll("tbody tr")).toHaveLength(r.receipt.components.length);
    const meta = await generateMetadata(params(r.id));
    expect(meta.robots).toEqual({ index: false, follow: false });
    expect(String(meta.description)).toContain("Anand Vihar");
  });

  it("answers not-found for an unknown link", async () => {
    setServicesForTests(testServices().services);
    await expect(SharedReceiptPage(params("zzzzzzzzzz"))).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
    expect((await generateMetadata(params("zzzzzzzzzz"))).description).toContain("does not exist or has expired");
  });

  it("explains an expired or mistyped link and offers the way home", () => {
    const doc = toDocument(renderToStaticMarkup(<ReceiptNotFound />));
    expect(doc.querySelector("h1")?.textContent).toContain("isn't available");
    expect(doc.querySelector("a")?.getAttribute("href")).toBe("/");
  });
});
