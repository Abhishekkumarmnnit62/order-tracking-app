# PaperTrail walkthrough

Allow about four minutes. Start with a fresh seed and the default business date. Open the dashboard, backend/src/services/orders.ts and backend/prisma/schema.prisma in advance. Use a demo operator name.

## 0:00–0:35 · Start with the workload

“PaperTrail helps a document services team answer two questions. Which orders need attention today, and what happened to a particular request? The dashboard is set to Monday, January 11. Eleven orders are open. Four are late and two are on hold. These counts overlap because pausing processing doesn’t extend a service commitment.”

Select Late, then On hold. Point to PT-1009 and open it to show the missing reason. Return to the dashboard.

## 0:35–1:05 · Inspect the data

“Searching for Priya returns two orders. They have different references but share the same email, service and receipt date. The warning lets an operator investigate without losing either record.”

Clear the search. Open PT-1001. Point out its January 7 deadline and empty history.

## 1:05–1:55 · Change an order

“The imported snapshot says Submitted. We don’t know who performed earlier steps, so the history starts empty.”

Enter Demo Operator and advance to Issued. Select Place on hold. Enter the operator again and show that a blank reason prevents confirmation. Enter “Confirm delivery address” and confirm.

“The deadline is unchanged. I can only resume from here. Once I confirm the address, resuming brings me back to Issued.”

Enter Demo Operator, resume and show the three newest-first events, including the hold reason.

## 1:55–2:25 · Check the customer view

Open Customer tracking in a separate tab. Enter PT-1004 with an incorrect email first, then lucas.pereira@example.com.

“The error gives the same feedback for an unknown reference and a wrong email. With matching details we see the paused status and January 18 target. The response excludes the unreadable passport note, staff names and internal events.”

## 2:25–3:10 · Plan the morning

Return to the operations tab and open Priority queue.

“If the lead has capacity for ten cases, there are nine candidates today. The list starts with missed deadlines. Look at Noah Fischer. His official date is January 22, but he needs the document by January 14. That puts him ahead of Tom, whose service deadline is January 15. His official risk stays on track.”

Show the hold review section. “Owen’s order is late and has no recorded reason. The team should investigate the blocker separately.”

## 3:10–4:15 · Explain the code and tradeoffs

Open the change function and point to the update predicate and transaction.

“Imagine two operators viewing version zero. The first update checks the version and increments it. The second update can no longer match, so the API returns a conflict. The history insert runs inside the same Prisma transaction. If it fails, the stage rolls back too. One integration test forces that failure.”

Show the relation in schema.prisma.

**New tool, about 15 seconds:** “Prisma and Vitest/Supertest were new to me. I learned them by following the schema, migration SQL, seed and Prisma Client calls in the services, then checking them with the Supertest API tests. The thing that confused me was re-running the seed after editing `orders.json`: existing references kept their old values. That is intentional because the upsert uses `update: {}`, so app edits survive. To load a replacement dataset I use a fresh SQLite file.”

“A limitation is that submitted cases may be waiting on an authority. I’d ask the lead when follow-up becomes useful and record that date. Before exposing this outside a local demo, I’d also require staff access controls.”

## Interview practice

**Why store dates as strings?** The inputs are calendar dates. Fixed-width YYYY-MM-DD values sort chronologically, and UTC day increments avoid local midnight shifts. Audit timestamps use Prisma DateTime, stamped with APP_TODAY plus the current time of day so history stays on the simulated date.

**Why does a Saturday receipt start on Monday?** The helper increments before counting. It skips Sunday and counts Monday as day one. Holidays have no special handling.

**Why do we need a version if SQLite serializes writes?** Two users can load the same old view before either submits. Serialized writes alone could still advance twice. The version ties the requested action to the snapshot the operator saw.

**How is the queue deterministic?** Working days overdue, effective date and stage age establish urgency. Unique reference breaks any remaining tie. The test reverses 40 tied records and verifies the same ten references.

**Why compute duplicate warnings before filtering?** A stage filter might hide the other matching order. The warning must still be visible. The comparison uses normalized email, service and receipt date.

**Could a customer access internal data?** Tracking returns only public order information, including the last processing step for paused orders. Separate operations routes lack access controls in this local exercise. They need an authorization boundary before deployment.

**What happens if setup runs twice?** Upsert matches the unique reference and applies an empty update to existing records. Real edits survive and no artificial history appears.

**How would you investigate a failed mutation?** Inspect the response status first. Check field names and required strings for 400, the order ID for 404 and the current version and stage for 409. Reload before deciding whether to retry.
