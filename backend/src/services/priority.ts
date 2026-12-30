import { today, elapsed, addWorkingDays } from "../utils/calendar";
import type { Summary } from "./orders";

function duration(days: number) {
  return days + (days === 1 ? " working day" : " working days");
}

function recommend(order: Summary) {
  const customer = order.neededBy && order.neededBy < order.due;
  const deadline = customer ? order.neededBy! : order.due;
  const label = customer ? "Customer deadline" : "Service deadline";
  const waiting = elapsed(order.stageSince, today);
  const overdue = elapsed(deadline, today);
  const urgency =
    deadline < today
      ? "missed (" + duration(overdue) + " overdue)"
      : deadline === today
        ? "today"
        : deadline <= addWorkingDays(today, 2)
          ? "within two working days"
          : "on " + deadline;
  return {
    ...order,
    deadline,
    waiting,
    overdue,
    reason: label + " " + urgency + " · " + duration(waiting) + " in stage",
  };
}
export function prioritize(rows: Summary[]) {
  const sorted = rows
    .filter((o) => o.stage !== "DELIVERED")
    .map(recommend)
    .sort(
      (a, b) =>
        b.overdue - a.overdue ||
        a.deadline.localeCompare(b.deadline) ||
        b.waiting - a.waiting ||
        a.reference.localeCompare(b.reference),
    );
  return {
    queue: sorted.filter((o) => o.stage !== "ON_HOLD").slice(0, 10),
    holds: sorted.filter((o) => o.stage === "ON_HOLD"),
  };
}
