import { beforeEach, afterAll, it, expect, vi } from "vitest";
import request from "supertest";
import { app } from "../src/app";
import { seed } from "../prisma/seed";
import { db } from "../src/config/db";
import { addWorkingDays, classify } from "../src/utils/calendar";
import { overview } from "../src/services/orders";
import { prioritize } from "../src/services/priority";
if (!/^file:\.\/test-[a-f0-9-]{36}\.db$/.test(process.env.DATABASE_URL ?? ""))
  throw Error("Run npm test");
const client = request(app);
const base = "/api/orders";
let id: number;
beforeEach(async () => {
  await db.orderHistory.deleteMany();
  await db.order.deleteMany();
  await seed();
  id = (await overview())[0].id;
});
afterAll(async () => {
  await db.$disconnect();
});
const patch = (action: string, body = {}, order = id) =>
  client
    .patch(base + "/" + order + "/" + action)
    .send({ operator: " Kim ", version: 0, ...body });
it.each(["01", "02", "03"])("starts after Friday or weekend %s", (day) => {
  expect(addWorkingDays("2027-01-" + day, 3)).toBe("2027-01-06");
});
it("classifies inclusive boundaries and completed work", () => {
  for (const [day, risk] of Object.entries({
    "08": "LATE",
    "11": "AT_RISK",
    "13": "AT_RISK",
    "14": "ON_TRACK",
  })) {
    expect(classify("ON_HOLD", "2027-01-" + day)).toBe(risk);
    expect(classify("DELIVERED", "2027-01-" + day)).toBe("COMPLETED");
  }
});
it("checks every seeded deadline, counts and warnings", async () => {
  await client.get("/api/health").expect(200);
  await seed();
  const rows = await overview();
  expect(rows.map((o) => o.due)).toEqual(
    "07 11 12 18 30 15 13 13 06 08 22 08"
      .split(" ")
      .map((d) => (d === "30" ? "2026-12-" : "2027-01-") + d),
  );
  expect(
    ["LATE", "AT_RISK", "ON_TRACK", "COMPLETED"].map(
      (r) => rows.filter((o) => o.risk === r).length,
    ),
  ).toEqual([4, 4, 3, 1]);
  expect(rows.filter((o) => o.warnings.length).map((o) => o.reference)).toEqual(
    ["PT-1007", "PT-1008", "PT-1009"],
  );
  expect(
    (await client.get(base + "/" + id).expect(200)).body.data.reference,
  ).toBe("PT-1001");
});
it("filters and rejects bad input", async () => {
  expect(
    (
      await client
        .get(
          base +
            "?stage=RECEIVED&risk=AT_RISK&service=FINGERPRINT&search=priya",
        )
        .expect(200)
    ).body.data,
  ).toHaveLength(2);
  await client.get(base + "?risk=bad").expect(400);
  await client.get(base + "/xyz").expect(400);
  await client.get(base + "/999999").expect(404);
});
it("advances once under concurrent writes and records exactly one event", async () => {
  const results = await Promise.all([patch("advance"), patch("advance")]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  await seed();
  expect((await overview())[0].stage).toBe("ISSUED");
  const history = (await client.get(base + "/" + id + "/history").expect(200))
    .body.data;
  expect(history).toHaveLength(1);
  expect(history[0]).toMatchObject({
    changedBy: "Kim",
    previousStage: "SUBMITTED",
    newStage: "ISSUED",
  });
});
it("stamps history on the simulated business date with the current time of day", async () => {
  const before = new Date();
  await patch("advance").expect(200);
  const [event] = (await client.get(base + "/" + id + "/history").expect(200))
    .body.data;
  const stamp = new Date(event.changedAt);
  expect([stamp.getFullYear(), stamp.getMonth(), stamp.getDate()]).toEqual([
    2027, 0, 11,
  ]);
  const clock = (date: Date) =>
    ((date.getHours() * 60 + date.getMinutes()) * 60 + date.getSeconds()) *
      1000 +
    date.getMilliseconds();
  const gap = Math.abs(clock(stamp) - clock(before));
  expect(Math.min(gap, 86_400_000 - gap)).toBeLessThan(60_000);
});
it("rejects skips, blank fields, invalid resume and delivered edits without history", async () => {
  await patch("advance", { stage: "DELIVERED" }).expect(400);
  await patch("advance", { operator: " " }).expect(400);
  await patch("hold", { reason: " " }).expect(400);
  await patch("resume").expect(409);
  const delivered = (await overview())[4].id;
  await patch("hold", { reason: "test" }, delivered).expect(409);
  await patch("advance", {}, delivered).expect(409);
  expect(await db.orderHistory.count()).toBe(0);
});
it("holds, blocks further actions and restores the exact stage", async () => {
  await patch("hold", { reason: " Missing ID " }).expect(200);
  await patch("hold", { reason: "again", version: 1 }).expect(409);
  await patch("advance", { version: 1 }).expect(409);
  expect(
    (await patch("resume", { version: 1 }).expect(200)).body.data,
  ).toMatchObject({
    stage: "SUBMITTED",
    stageSince: "2027-01-11",
    heldFrom: null,
    holdReason: null,
  });
  expect(await db.orderHistory.count()).toBe(2);
});
it("rolls back the stage if history insertion fails", async () => {
  await db.$executeRawUnsafe(
    "CREATE TRIGGER reject_event BEFORE INSERT ON OrderHistory BEGIN SELECT RAISE(ABORT,'test'); END",
  );
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    await patch("advance").expect(500);
    expect(logged).toHaveBeenCalledOnce();
    expect((await overview())[0].version).toBe(0);
  } finally {
    logged.mockRestore();
    await db.$executeRawUnsafe("DROP TRIGGER reject_event");
  }
});
it("allows only consecutive steps from receipt to delivery", async () => {
  const received = (await overview())[2];
  const steps = ["DOCS_CHECKED", "SUBMITTED", "ISSUED", "DELIVERED"];
  for (const [version, stage] of steps.entries()) {
    const response = await patch("advance", { version }, received.id).expect(
      200,
    );
    expect(response.body.data.stage).toBe(stage);
  }
  await patch("advance", { version: 4 }, received.id).expect(409);
  expect(await db.orderHistory.count()).toBe(4);
});
it("tracks normalized credentials and discloses only public fields", async () => {
  const track = (reference: string, email: string) =>
    client.post("/api/track").send({ reference, email });
  const bad = await track("PT-1003", "wrong@example.com").expect(404);
  expect(
    (await track("PT-9999", "wrong@example.com").expect(404)).body,
  ).toEqual(bad.body);
  expect(
    (await track("PT-1003", " MEI.Tanaka@example.com ").expect(200)).body.data,
  ).toEqual({
    reference: "PT-1003",
    service: "FINGERPRINT",
    stage: "RECEIVED",
    due: "2027-01-12",
  });
  expect(
    (await track("PT-1004", "lucas.pereira@example.com")).body.data,
  ).toEqual({
    reference: "PT-1004",
    service: "POLICE_CERT",
    stage: "ON_HOLD",
    progress: "RECEIVED",
    due: "2027-01-18",
  });
});
it("rejects invisible audit values and missing or stale versions", async () => {
  await patch("advance", { operator: "\u200b" }).expect(400);
  await patch("hold", { reason: "\u0000" }).expect(400);
  await patch("advance", { version: undefined }).expect(400);
  await patch("advance", { version: 1 }).expect(409);
  expect(await db.orderHistory.count()).toBe(0);
});
it("resumes an imported hold without inventing a reason or resetting its deadline", async () => {
  const held = (await overview())[8];
  expect(held.risk).toBe("LATE");
  await patch("resume", {}, held.id).expect(200);
  const updated = (await overview())[8];
  expect(updated).toMatchObject({
    stage: "DOCS_CHECKED",
    due: held.due,
    risk: "LATE",
    warnings: [],
  });
  expect(await db.orderHistory.findMany()).toMatchObject([
    { action: "RESUME", reason: null },
  ]);
});
it("ranks by urgency then waiting time, separates holds and caps ties", async () => {
  const { queue, holds } = (await client.get(base + "/priority").expect(200))
    .body.data;
  const refs = (rows: { reference: string }[]) =>
    rows.map((o) => o.reference.slice(-2));
  expect(refs(queue)).toEqual([
    "01",
    "12",
    "10",
    "02",
    "03",
    "07",
    "08",
    "11",
    "06",
  ]);
  expect(refs(holds)).toEqual(["09", "04"]);
  const first = (await overview())[0];
  const many = Array.from({ length: 40 }, (_, i) => ({
    ...first,
    reference: "PT-" + (1000 + i),
  }));
  expect(prioritize([...many].reverse()).queue.map((o) => o.reference)).toEqual(
    many.slice(0, 10).map((o) => o.reference),
  );
});
