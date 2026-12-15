# Testing

`npm test` runs 441 tests in 40 files (Vitest 5), measures coverage and fails below the thresholds below. `npm run lint` type-checks. Both run in CI on every push.

## Coverage

Measured by `npm test` (V8) over **every** application file in `src/`, including files no test imports. Only the tests
and test helpers are left out.

| | Measured | Build fails below |
| --- | --- | ---: |
| Lines | 98.42% ( 1874/1904 ) | 97% |
| Statements | 97.76% ( 2145/2194 ) | 96% |
| Functions | 97.36% ( 629/646 ) | 96% |
| Branches | 91.8% ( 1019/1110 ) | 90% |

Coverage shows which code ran, not that every result was checked; the table below says what each file actually proves.
The gap that remains is mostly defensive branches (blocked storage, missing browser features).

## What each file proves

| File | Tests | Proves |
| --- | ---: | --- |
| `src/lib/impactEngine.test.ts` | 17 | The numbers: 220 µg/m³ for 24 h is 10 cigarette-equivalents; 180 sq ft at 10 ft needs 255 m³/h; 20 km by metro is 648 g CO₂ |
| `src/lib/airQuality.test.ts` | 27 | AQI breakpoints, safe-window search, advice downgrades |
| `src/lib/security.test.ts` | 27 | Image checks (magic bytes, size), text stripping, model-output validation |
| `src/lib/sky.test.ts` | 23 | The sky is a continuous function of the hour; sun, moon, star and cloud behaviour |
| `src/server/config.test.ts` | 9 | Configuration collects *all* problems; a bad config is refused |
| `src/server/logger.test.ts` | 10 | Cloud Logging JSON shape, secret redaction, error reporting markers |
| `src/server/http/http.test.ts` | 24 | Client-IP resolution (including the spoofing case), rate limiter, handler behaviour |
| `src/server/services/services.test.ts` | 20 | Vision, explanation (number guard), receipts and analytics services against fake providers |
| `src/server/services/airQuality.test.ts` | 12 | Cell caching, request coalescing, stale-if-error, cache outage tolerance |
| `src/server/adapters/google/airQuality.test.ts` | 10 | Response parsing; the exact request shape Google accepts; the forecast is stamped with its provider and fetch time |
| `src/server/adapters/firestore/*.test.ts` | 22 | Budget under concurrency and exhaustion; cache, receipts, analytics against an in-memory Firestore fake; the module loader |
| `src/server/adapters/storage.contract.test.ts` | 16 | One contract that every storage adapter must pass |
| `src/app/api/routes.test.ts` | 29 | Every route end to end: validation, errors, cross-site refusal, privacy headers |
| `src/components/accessibility.test.tsx` | 7 | axe-core (WCAG 2.1 A/AA and best practice) on the first screen and **every tab**; landmarks, skip link, slider text, table alternative, switches; plus a self-check that the harness catches deliberately bad markup |
| `src/lib/i18n/i18n.test.ts` | 8 | The English and Hindi catalogues have the same keys; every number-bearing Hindi sentence keeps all its figures; the Hindi advice states the same thresholds and minutes as the English engine text; the Hindi explanation carries only the engine's figures; language selection order (`?lang=`, saved choice, browser) |
| `src/components/language.test.tsx` | 6 | The switch toggles the whole interface and `<html lang>`, remembers the choice, re-renders a status message already on screen, opens from `?lang=hi`; **every tab in Hindi passes axe**; English-only data inside Hindi is marked `lang="en"` |
| `src/lib/contrast.test.ts` | 6 | Reads the high-contrast colour tokens straight from `globals.css` and checks every text/background pairing, by day and by night, against WCAG AAA (7:1) |
| `src/components/contrast.test.tsx` | 8 | The high-contrast toggle: off by default, on/off with `aria-pressed`, remembered, starts from the device's "more contrast" setting, `?contrast=` beats a saved choice beats the device, label follows the language, axe clean on every tab with the mode on |
| `src/lib/personalAdvice.test.ts` | 12 | Who-is-at-home guidance: children, older adults and people with lung or heart conditions get stricter limits than healthy adults in the same air; the limits switch exactly at their documented AQI; the best outing hour ignores the night; airing is shortened only when a sensitive member lives here and the window is still polluted |
| `src/lib/horizonGeometry.test.ts` | 7 | The chart's coordinates: the curve starts and ends on the data, hours map onto the plot edges, higher pollution sits higher, the low-smog band is sized from the window |
| `src/components/placeSearch.test.tsx` | 4 | Search any place: results load that place's forecast and local-time label, typed coordinates skip the geocoder, empty / too-short / unavailable are each explained, Hindi works and the dialog passes axe |
| `src/server/services/geocoding.test.ts`, `adapters/openmeteo/geocoding.test.ts`, `src/lib/places.test.ts` | 14 | Geocoder answers are parsed defensively (bad entries skipped, text truncated, count capped), cached by normalised query, survive a cache outage and fail as a generic 503; query and coordinate parsing |
| `src/server/geo/timezone.test.ts`, `src/lib/ist.test.ts` | 6 | Coordinates resolve to the right IANA zone worldwide; clock labels use the place's zone (IST for India) |
| `src/lib/cities.test.ts` | 6 | The city list: unique, inside India, accepted by the API's coordinate check, named in English and Hindi; the Delhi-NCR box used to caveat GRAP elsewhere |
| `src/components/personalisation.test.tsx` | 8 | Picking Mumbai fetches Mumbai's coordinates and never shows "New Delhi"; the source name and an IST "updated" time appear for live data; the GRAP note appears outside the NCR; guidance appears per household group, in Hindi too, and who lives at home is remembered |
| `src/server/http/security.test.ts` | 17 | Foreign requests are refused by Fetch Metadata and by `Origin` (opaque, look-alike and forged-header cases); the per-client daily limit; the limiter's memory cap; and every API route file declares its protections |
| `src/components/receiptFlows.test.tsx` | 8 | The receipt: Gemini text swapped in and labelled, template kept on failure, Hindi never calls Gemini, only inputs are sent, copy and share-link success and failure |
| `src/components/roomScan.test.tsx` | 12 | Photo scan: type and size refused before any upload, the result fills the room in, each refusal reason is explained, resize failure allows a retry; sample rooms, sliders and filter choice |
| `src/components/interactions.test.tsx` | 19 | Pause-motion control, translated footer, 24-hour scrub and playback, arrow-key tabs and the Back button, household limits, corrupt stored data, community tools, location success, failure and refusal |
| `src/lib/browser.test.ts` | 10 | Analytics send nothing when opted out and never break the page; error envelopes; share links; photos are shrunk, never enlarged |
| `src/server/adapters/gemini/gemini.test.ts` | 7 | What is sent to Gemini, that its reply is re-validated or discarded, and the timeout |
| `src/server/runtime.test.ts` | 10 | Firestore readiness (success, refusal, timeout), the composition root, and start-up checks that stop a bad production server without printing keys |
| `src/app/pages.test.tsx` | 5 | The page shell (language, zoom allowed, one main landmark), the shared receipt page, its no-index metadata and its not-found cases |
| `src/hooks/effects.test.ts` | 6 | The sky animation, reduced motion and cleanup; the pointer highlight, off on touch screens |
| `src/app/api/openapi.test.ts` | 3 | `docs/openapi.yaml` and the real routes cannot drift apart |

## Three levels of confidence

1. **Always:** unit, service and route tests, with faked providers.
2. **CI, on the Firestore emulator:** the storage contract runs against *real Firestore semantics*, not just the fake.
3. **CI, in the built container:** boots the production image, calls `/api/healthz` and `/api/readyz`, and checks that a
   bad configuration stops the container and that the Firestore client loads inside the bundle.

## Live verification (a record, not an automated test)

After the first Cloud Run deployment, these were run by hand against the real service and real Google APIs:

| Check | Result |
| --- | --- |
| `/api/readyz` against real Firestore | `ok` |
| `/api/air-quality` with the real key | Live 24-hour forecast; repeat call served from the shared cache |
| `/api/explain` with the real Gemini key | `source: gemini`, text accepted by the number guard |
| Share link create, fetch, page render | All succeeded |
| Cross-site request | 403 |
| Invalid analytics event | 400 |

## Bugs that only the real systems exposed

The faked tests could not have caught these; running against the real services did.

| Bug | Found by |
| --- | --- |
| The Firestore client failed to load in the production bundle (`a is not a constructor`) | First live `/api/readyz`. Now guarded by a unit test and a CI step |
| The Air Quality request put `startTime`/`endTime` at the top level; Google rejects it with HTTP 400 (live data silently fell back to demo) | Calling the live API. Now locked in by a request-shape test |
| `gemini-2.5-flash` returns 404 for new keys, so every explanation silently used the template | Reading the live logs. Newer flash models spend the token budget on hidden thinking and truncate the reply; `gemini-3.1-flash-lite` was chosen after comparing them |

## Not covered

- **No live-API tests in CI** (they would need keys and cost money). The live checks above are manual.
- **No browser or end-to-end UI tests.** Accessibility is checked in jsdom (structure, names, roles), which cannot judge colour contrast or real screen-reader behaviour.
- **Photo analysis** has been tested against the real Gemini API with a synthetic image only, not a real room photo through
  the deployed route.
- The deploy workflow and `infra/setup.sh` have not been run (deployment was done with `gcloud` directly).
- The indoor model is not validated against sensors.
