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

Setup copies backend/.env.example to backend/.env if missing, generates Prisma Client, deploys committed migrations and seeds backend/prisma/dev.db. No external database is required. Rerunning setup inserts absent references and preserves existing edits and history. Stop servers before regenerating Prisma Client on Windows. For a fresh demo, set DATABASE_URL in backend/.env to a new file such as `file:./demo.db`, run setup and restart. APP_TODAY accepts YYYY-MM-DD and defaults to 2027-01-11. PORT configures Express and the development proxy.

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

Received → Docs checked → Submitted → Issued → Delivered. Each advance moves one step. Active stages allow a hold with a reason. Resume restores heldFrom and clears hold fields. Every change requires an operator and resets stageSince to APP_TODAY. Audit timestamps record actual write time, which can differ from the simulated date. No events are inferred from imported snapshots.

- Raw JSON retains original input. Import and verification trim and lowercase email, including PT-1003. Reference lookup trims and uppercases input.
- Matching normalized email, service and receipt date flag PT-1007 and PT-1008 as possible duplicates. Both references remain independently actionable.
- PT-1009 retains its missing reason. Reviewers see the gap and can resume from Docs checked. A new hold always requires a reason.

On 11 January 2027 the original 12 orders include 11 open, 4 late, 4 at risk, 3 on track and 1 delivered. Two open orders are held, leaving 9 candidates. Tests check all twelve deadlines individually.

## Part 2 — Morning priorities

Exclude delivered orders and send held orders to a separate review list. For each remaining order, choose the earlier of the service deadline and any customer deadline. Sort by most working days overdue, then earliest effective date, then longest working time in the current stage, then reference. Take the first ten. This surfaces broken commitments first and reduces waiting among equally urgent orders. Each row explains which deadline matters and how long the stage has lasted.

A submitted order waiting on an external authority may be urgent but impossible to move today. It could displace a document that staff can issue immediately. The dataset lacks a next-action owner or follow-up date.

I would ask the operations lead, “How do you decide when a submitted case is ready for follow-up, and where could we record that signal?”

## Prisma learning notes

The schema defines the Order to OrderHistory relation and unique reference. Seed upserts leave existing rows untouched. Each update matches both id and version and increments version in the same transaction as the history insert. A second writer using the old version cannot apply another transition. A test deliberately blocks history insertion with a SQLite trigger and checks rollback.

**Applicant to complete** — Describe your actual first experience with Prisma, what you tried and how you verified it.

## Scope and next steps

The root package overrides two dependencies of @prisma/config to address npm audit findings while retaining Prisma 6. The deepmerge-ts override crosses a major version. Recheck client generation, migration and seeding when updating Prisma, and remove these pins when the CLI ships compatible patched versions.

This is a local exercise. Operator names are self-reported. Anyone with network access to the operations API can read or change orders. The limited tracking response alone cannot protect those endpoints. Before public deployment, restrict staff access, add verified operator identities, rate-limit tracking and protect transport. For larger workloads move filtering and pagination into database queries, index duplicate keys and collect follow-up dates. The fixed business date needs a live clock for real operations. No holiday calendar or automatic polling is included.

## AI disclosure and time

OpenAI Codex generated the implementation, migration through Prisma CLI, seed, tests, documentation and demo outline from the supplied assignment. It ran commands, corrected build and test issues and checked key browser flows. The applicant should independently review the code, repeat setup on a clean checkout, validate business assumptions with the team and rehearse the demo before submission.

**Applicant to complete** — Approximate personal time spent, including review and modifications: ___ hours. Add any personal changes and verification performed.

See [the walkthrough and interview questions](DEMO_SCRIPT.md).
