import { normalizePlaceQuery } from "@/lib/places";
import { badRequest } from "@/server/errors";
import { defineRoute, json } from "@/server/http/handler";

export const runtime = "nodejs";

/** GET /api/geocode?q=: up to five places matching a name, anywhere in the world (cached, rate limited). */
export const GET = defineRoute(
  { name: "geocode", rateLimit: { limit: 20, windowMs: 60_000 }, dailyLimit: 300, sameOriginOnly: true },
  async ({ req, services }) => {
    const query = normalizePlaceQuery(new URL(req.url).searchParams.get("q"));
    if (!query) throw badRequest("Enter between 2 and 80 characters, without control characters or angle brackets.", "invalid_query");
    const results = await services.geo.search(query);
    return json({ results }, { headers: { "Cache-Control": "private, max-age=3600" } });
  },
);
