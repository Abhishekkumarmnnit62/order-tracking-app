# PaperTrail

PaperTrail helps a document services team monitor service commitments, record handoffs and decide which ten orders to work on first. Customers can check progress with a reference and registered email.

## Run locally

Use Node.js 20.19+ or 22.12+ and npm 10. Tested with Node 20.20 and npm 10.8 on Windows. From the repository root run these commands. In PowerShell use npm.cmd if script execution is disabled.

```sh
npm ci
npm run setup
npm run dev
```

Open [the dashboard](http://127.0.0.1:5173). Vite proxies /api to Express on port 3000. Stop both with Ctrl+C.

Setup copies backend/.env.example to backend/.env if missing, generates Prisma Client, deploys committed migrations and seeds backend/prisma/dev.db. No external database is required. Rerunning setup inserts absent references and preserves existing edits and history. Stop servers before regenerating Prisma Client on Windows. For a fresh demo, or when replacing `backend/data/orders.json` with a new dataset, set DATABASE_URL in backend/.env to a new file such as `file:./demo.db`, run setup and restart; existing references are never overwritten by the seed. APP_TODAY accepts YYYY-MM-DD and defaults to 2027-01-11. PORT configures Express and the development proxy.

| Command | Purpose |
| --- | --- |
| npm test | Migrate a uniquely named SQLite file under backend/prisma, run Vitest and Supertest, then remove that run's database. |
| npm run check | Strict TypeScript checks for both workspaces |
| npm run build | Compile backend and bundle frontend |
| npm start | Serve the built app and API together on [port 3000](http://127.0.0.1:3000) |

## Screens and architecture

- **/** shows global totals and a searchable table. Local filters keep the small dataset responsive. Scroll horizontally on narrow screens.
- **/orders/:id** shows progress, dates, warnings, changes and the operator form.
- **/priority** separates today's recommendations from hold review.
- **/track** verifies a reference and email. Try PT-1003 with mei.tanaka@example.com.

The npm workspaces contain a React, TypeScript, Vite and Tailwind client and a Node.js, Express 5 and TypeScript server. Each page has a normal URL with server fallback. The client uses fetch and type-only imports to share domain shapes. Express routes validate HTTP input and delegate to services. Prisma 6 manages SQLite persistence. The overview computes risk and duplicate warnings across all rows before filtering so a hidden match still raises a warning.

## HTTP contract

Responses wrap results in `data` and failures in `error`. IDs are numeric. Validation failures return 400, missing records and failed verification return 404, and invalid transitions or stale writes return 409.

| Method and path | Input or result |
| --- | --- |
| GET /api/health | Database availability and reference date |
| GET /api/orders | Optional stage, risk, service and search query parameters. Search covers reference, name and email. |
| GET /api/orders/priority | queue and holds arrays |
| GET /api/orders/:id | Order with current version, warnings, due date and risk |
| GET /api/orders/:id/history | Newest events first |
| PATCH /api/orders/:id/advance | JSON operator and version |
| PATCH /api/orders/:id/hold | JSON operator, version and reason |
| PATCH /api/orders/:id/resume | JSON operator and version |
| POST /api/track | JSON reference and email. Returns reference, service, stage and due. Paused orders also return progress for the public step indicator. |

For example, read the order first and submit `{"operator":"Kim","version":0,"reason":"Awaiting passport scan"}` to its hold endpoint if the version is zero. Reload after a conflict. The server selects the next stage and rejects unexpected body keys.

## Business rules and import decisions

Date-only fields use sortable ISO strings. UTC arithmetic counts weekdays strictly after receipt, including public holidays that fall on weekdays. Police certificates take 10 working days, apostilles 7 and fingerprints 3. Saturday receipt PT-1006 starts counting on Monday 4 January and falls due on Friday 15 January.

Delivered always means completed, including PT-1005, delivered after its deadline. Other orders are late after the official due date and at risk from two working days before it through the date itself. Remaining orders are on track. Holds never stop the clock. Customer dates affect recommendations only.

Received → Docs checked → Submitted → Issued → Delivered. Each advance moves one step. Active stages allow a hold with a reason. Resume restores heldFrom and clears hold fields. Every change requires an operator and resets stageSince to APP_TODAY. History timestamps use APP_TODAY with the current local time of day, so audit entries stay on the simulated date. No events are inferred from imported snapshots.

- Raw JSON retains original input. Import and verification trim and lowercase email, including PT-1003. Reference lookup trims and uppercases input.
- Matching normalized email, service and receipt date flag PT-1007 and PT-1008 as possible duplicates. Both references remain independently actionable.
- PT-1009 retains its missing reason. Reviewers see the gap and can resume from Docs checked. A new hold always requires a reason.

On 11 January 2027 the original 12 orders include 11 open, 4 late, 4 at risk, 3 on track and 1 delivered. Two open orders are held, leaving 9 candidates. Tests check all twelve deadlines individually.

## Part 2 — Morning priorities

Exclude delivered orders and send held orders to a separate review list. For each remaining order, choose the earlier of the service deadline and any customer deadline. Sort by most working days overdue, then earliest effective date, then longest working time in the current stage, then reference. Take the first ten. This surfaces broken commitments first and reduces waiting among equally urgent orders. Each row explains which deadline matters and how long the stage has lasted.

A submitted order waiting on an external authority may be urgent but impossible to move today. It could displace a document that staff can issue immediately. The dataset lacks a next-action owner or follow-up date.

I would ask the operations lead, “How do you decide when a submitted case is ready for follow-up, and where could we record that signal?”

## New tool notes: Prisma and Vitest/Supertest

Prisma (with SQLite) and Vitest + Supertest were new to me on this project. I learned them by walking through the code in the same order as the commits: reading `schema.prisma` and the generated migration SQL, running migrations and the seed, then following the Prisma Client calls in `services/orders.ts` and the API tests. Supertest made it easy to call the Express routes directly, and the test runner script (`backend/tests/run.ts`) showed how to point a throwaway SQLite file at each test run.

The schema defines the Order to OrderHistory relation and unique reference. Seed upserts leave existing rows untouched. Each update matches both id and version and increments version in the same transaction as the history insert. A second writer using the old version cannot apply another transition. A test deliberately blocks history insertion with a SQLite trigger and checks rollback.

The thing that confused me most was re-running the seed after changing `orders.json`: existing references kept their old values and only new references were inserted. That is intentional (`upsert` with `update: {}`), so edits made in the app are never overwritten. Loading a replacement dataset therefore needs a fresh SQLite file, which is documented above so the behaviour is not mistaken for a bug.

## Scope and next steps

The root package overrides two dependencies of @prisma/config to address npm audit findings while retaining Prisma 6. The deepmerge-ts override crosses a major version. Recheck client generation, migration and seeding when updating Prisma, and remove these pins when the CLI ships compatible patched versions.

A final check with a different dataset showed two gaps worth closing next: the seed does not validate imported data, so dates such as `2027-02-30` or `08/01/2027` silently roll over instead of failing, and replacing the dataset relies on switching to a fresh database because existing rows are kept. A small import validator (strict `YYYY-MM-DD`, known service/stage, unique references) and an explicit replace-dataset option would fix both.

This is a local exercise. Operator names are self-reported. Anyone with network access to the operations API can read or change orders. The limited tracking response alone cannot protect those endpoints. Before public deployment, restrict staff access, add verified operator identities, rate-limit tracking and protect transport. For larger workloads move filtering and pagination into database queries, index duplicate keys and collect follow-up dates. The fixed business date needs a live clock for real operations. No holiday calendar or automatic polling is included.

## AI disclosure and time

OpenAI Codex generated the first implementation: Prisma migration through the CLI, seed, services, routes, frontend, tests, README and demo outline. It ran commands and corrected build and test issues during that session. In the final review an AI reviewer ran the checks below and pushed the repository to GitHub. I reviewed the results and the code against the brief before submission. My own time went into reviewing and verifying the work rather than editing application code.

What was checked:

- `npm test` (16/16 tests), `npm run check` and `npm run build`.
- The production build (`npm start`) serves `/`, `/orders/:id`, `/priority`, `/track` and `/api/health`.
- Seeded counts on 11 January 2027: 12 orders, 4 late, 4 at risk, 3 on track, 1 completed; priority queue has 9 candidates and 2 held orders in the review list.
- Customer tracking: `PT-1003` with `mei.tanaka@example.com` returns public fields only, a wrong email returns the same 404 as an unknown reference, and advancing a delivered order returns 409.
- A different four-order dataset loaded into a separate SQLite file produced the expected deadlines, risk, priority queue and tracking result.

One thing the AI got wrong: the first tracking endpoint returned no progress for paused orders, so a held customer saw only "On hold". Commit `1bdf6af` added the stage where the order was paused, without exposing the hold reason, and tightened validation so invisible-only operator names and reasons are rejected. A later check caught that history timestamps used the real system clock, so entries showed 30 December 2026 even though the business date was 11 January 2027; they now combine `APP_TODAY` with the current time of day, with a test covering it. I also had to understand that re-running the seed keeps existing rows by design, as described above.

Time: about 5–6 hours in total, including reading the generated code, checking the rules against the brief, reviewing the verification above and preparing the submission. The commit timestamps (30 December 2026, about 19 minutes) are the AI generation session; the rest was review, testing and documentation.

See [the walkthrough and interview questions](DEMO_SCRIPT.md).
