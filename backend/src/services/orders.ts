import type { Action, Order, Stage } from "@prisma/client";
import { db } from "../config/db";
import { ApiError } from "../middleware/errors";
import {
  addWorkingDays,
  targets,
  classify,
  today,
  simulatedNow,
} from "../utils/calendar";
export const dueDate = (o: Order) =>
  addWorkingDays(o.receivedOn, targets[o.service]);
export async function findOrder(id: number) {
  const order = await db.order.findUnique({ where: { id } });
  if (!order) throw new ApiError(404, "Order not found");
  return order;
}
export async function overview() {
  const rows = await db.order.findMany({ orderBy: { reference: "asc" } });
  const key = (o: Order) => JSON.stringify([o.email, o.service, o.receivedOn]);
  const groups = new Map<string, string[]>();
  for (const row of rows)
    groups.set(key(row), [...(groups.get(key(row)) ?? []), row.reference]);
  return rows.map((row) => {
    const due = dueDate(row);
    const others = groups.get(key(row))!.filter((ref) => ref !== row.reference);
    const warnings: string[] = [];
    if (others.length)
      warnings.push("Possible duplicate of " + others.join(", "));
    if (row.stage === "ON_HOLD" && !row.holdReason?.trim())
      warnings.push("Missing hold reason");
    return { ...row, due, risk: classify(row.stage, due), warnings };
  });
}
export type Summary = Awaited<ReturnType<typeof overview>>[number];
const next: Partial<Record<Stage, Stage>> = {
  RECEIVED: "DOCS_CHECKED",
  DOCS_CHECKED: "SUBMITTED",
  SUBMITTED: "ISSUED",
  ISSUED: "DELIVERED",
};
export async function change(
  id: number,
  action: Action,
  version: number,
  changedBy: string,
  reason: string | null,
) {
  const order = await findOrder(id);
  const previousStage = order.stage;
  if (version !== order.version)
    throw new ApiError(409, "Order changed. Reload before editing.");
  let stage: Stage | undefined;
  if (action === "ADVANCE") stage = next[previousStage];
  if (action === "HOLD" && next[previousStage]) stage = "ON_HOLD";
  if (
    action === "RESUME" &&
    previousStage === "ON_HOLD" &&
    order.heldFrom &&
    next[order.heldFrom]
  )
    stage = order.heldFrom;
  if (!stage) throw new ApiError(409, "Action unavailable at this stage");
  // The version predicate guards the snapshot even if another operator writes first.
  return db.$transaction(async (tx) => {
    const updated = await tx.order.update({
      where: { id, version },
      data: {
        version: { increment: 1 },
        stage,
        stageSince: today,
        heldFrom: action === "HOLD" ? previousStage : null,
        holdReason: reason,
      },
    });
    await tx.orderHistory.create({
      data: {
        orderId: id,
        action,
        previousStage,
        newStage: updated.stage,
        changedBy,
        changedAt: simulatedNow(),
        reason,
      },
    });
    return updated;
  });
}
