import { Router } from "express";
import { Service, Stage } from "@prisma/client";
import { db } from "../config/db";
import { ApiError } from "../middleware/errors";
import { normalizeEmail } from "../utils/email";
import { risks, today } from "../utils/calendar";
import { change, overview, findOrder, dueDate } from "../services/orders";
import { prioritize } from "../services/priority";

export const api = Router();
function invalid(message: string): never {
  throw new ApiError(400, message);
}
function field(value: unknown, name: string) {
  if (
    typeof value !== "string" ||
    value.length > 500 ||
    !/[^\s\p{Cf}\p{Cc}]/u.test(value) ||
    /\p{Cc}/u.test(value.trim())
  )
    invalid("Invalid " + name);
  return value.trim();
}
function keys(body: unknown, allowed: string[]) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).some((k) => !allowed.includes(k))
  )
    invalid("Invalid fields");
}
function parseId(value: string) {
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 2147483647)
    invalid("Invalid order ID");
  return Number(value);
}
api.get("/health", async (_, res) => {
  await db.$queryRaw`SELECT 1`;
  res.json({ data: { ok: true, today } });
});
api.get("/orders", async (req, res) => {
  const q = req.query;
  keys(q, ["stage", "service", "risk", "search"]);
  function filter(name: string, allowed?: readonly string[]) {
    if (q[name] === undefined) return "";
    const value = field(q[name], name);
    if (allowed && !allowed.includes(value)) invalid("Invalid " + name);
    return value;
  }
  const stage = filter("stage", Object.values(Stage)),
    service = filter("service", Object.values(Service)),
    risk = filter("risk", risks),
    search = filter("search").toLowerCase();
  const data = (await overview()).filter(
    (o) =>
      (!stage || stage === o.stage) &&
      (!service || service === o.service) &&
      (!risk || risk === o.risk) &&
      [o.reference, o.customerName, o.email].some((s) =>
        s.toLowerCase().includes(search),
      ),
  );
  res.json({ data, today });
});
api.get("/orders/priority", async (_, res) => {
  res.json({ data: prioritize(await overview()), today });
});
api.get("/orders/:id", async (req, res) => {
  const id = parseId(req.params.id);
  const data = (await overview()).find((o) => o.id === id);
  if (!data) throw new ApiError(404, "Order not found");
  res.json({ data });
});
api.get("/orders/:id/history", async (req, res) => {
  const { id } = await findOrder(parseId(req.params.id));
  res.json({
    data: await db.orderHistory.findMany({
      where: { orderId: id },
      orderBy: { id: "desc" },
    }),
  });
});
for (const action of ["ADVANCE", "HOLD", "RESUME"] as const) {
  api.patch("/orders/:id/" + action.toLowerCase(), async (req, res) => {
    const body = req.body;
    keys(
      body,
      action === "HOLD"
        ? ["operator", "reason", "version"]
        : ["operator", "version"],
    );
    if (!Number.isSafeInteger(body.version) || body.version < 0)
      invalid("Current version required");
    const data = await change(
      parseId(String(req.params.id)),
      action,
      body.version,
      field(body.operator, "operator"),
      action === "HOLD" ? field(body.reason, "reason") : null,
    );
    res.json({ data });
  });
}
api.post("/track", async (req, res) => {
  keys(req.body, ["reference", "email"]);
  const reference = field(req.body.reference, "reference").toUpperCase(),
    email = normalizeEmail(field(req.body.email, "email"));
  const order = await db.order.findUnique({ where: { reference } });
  if (!order || email !== order.email)
    throw new ApiError(404, "Unable to verify order. Check both details.");
  const { service, stage } = order;
  const progress = stage === "ON_HOLD" ? order.heldFrom : undefined;
  res.json({
    data: { reference, service, stage, progress, due: dueDate(order) },
  });
});
