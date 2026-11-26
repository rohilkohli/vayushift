# Security policy

## Reporting a vulnerability

Please report it privately through this repository's **Security** tab ("Report a vulnerability"). Do not open a public
issue with exploit details. The same contact is published at `/.well-known/security.txt` on the live service.

## What protects the sensitive operations

Every route that writes data or spends paid quota refuses other origins and is rate limited. A test
([`src/server/http/security.test.ts`](src/server/http/security.test.ts)) reads the route files and fails the build if a
new route is added without these protections.

| Operation | Why it is sensitive | Foreign origin refused | Per minute | Per day per client | Daily budget for everyone | Input control |
| --- | --- | :---: | ---: | ---: | :---: | --- |
| `POST /api/analyze-room` | Paid vision model; receives a photo | Yes | 10 | 40 | Yes | Size capped on the stream, real file signature checked, never stored |
| `POST /api/explain` | Paid language model | Yes | 20 | 300 | Yes | Inputs only; the server computes the numbers and rejects invented ones |
| `POST /api/receipts` | Writes to the database | Yes | 20 | 100 | - | Inputs only, validated; expires; unguessable id |
| `GET /api/air-quality` | Paid forecast API | Yes | 30 | - | Yes | Coordinates validated, rounded and snapped to a cell |
| `POST /api/events` | Writes counters | Yes | 120 | - | - | Closed set of events and values; honours GPC and Do Not Track |

"Foreign origin" is decided from both `Sec-Fetch-Site` and the `Origin` header
([`origin.ts`](src/server/http/origin.ts)). A non-browser client sends neither and is bounded by the limits and budgets.
Per-client limits are held per instance; the shared daily budget, which fails closed, is what bounds spend.

The full threat model, with the test behind each control, is in [`docs/SECURITY.md`](docs/SECURITY.md).
