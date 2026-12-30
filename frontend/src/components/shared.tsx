import { Check, TriangleAlert } from "lucide-react";
import type { Order } from "../services/api";
export const services = {
  POLICE_CERT: "Police certificate",
  APOSTILLE: "Apostille",
  FINGERPRINT: "Fingerprint",
};
export const stages = {
  RECEIVED: "Received",
  DOCS_CHECKED: "Docs checked",
  SUBMITTED: "Submitted",
  ISSUED: "Issued",
  DELIVERED: "Delivered",
  ON_HOLD: "On hold",
};
export const flow = (Object.keys(stages) as Order["stage"][]).slice(0, -1);
export const risks = {
  LATE: "Late",
  AT_RISK: "At risk",
  ON_TRACK: "On track",
  COMPLETED: "Completed",
};
export function date(value: string | null, long = false) {
  return value
    ? new Date(value).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: long ? "numeric" : undefined,
        timeZone: "UTC",
      })
    : "—";
}
export function Badge({ risk }: { risk: Order["risk"] }) {
  return <span className={"badge " + risk}>{risks[risk]}</span>;
}
export function Feedback({ error }: { error: string }) {
  return error ? (
    <p role="alert">
      {error} <a href="">Retry</a>
    </p>
  ) : (
    <p role="status">Loading…</p>
  );
}
export function Warnings({ order }: { order: Order }) {
  return order.warnings.map((w) => (
    <p key={w} className="flex items-center gap-2 text-amber-800 text-sm">
      <TriangleAlert size={16} />
      {w}
    </p>
  ));
}
export function Progress({ stage }: { stage: Order["stage"] }) {
  if (stage === "ON_HOLD")
    return (
      <p className="bg-amber-50 text-amber-900 p-3 rounded-lg">
        Processing paused · On hold
      </p>
    );
  const index = flow.indexOf(stage);
  return (
    <ol className="flex flex-col sm:flex-row gap-3 my-5">
      {flow.map((s, i) => (
        <li
          key={s}
          aria-current={s === stage ? "step" : undefined}
          className={
            "flex-1 flex items-center gap-2 text-xs font-semibold " +
            (i <= index ? "text-blue-700" : "text-slate-500")
          }
        >
          <span
            className={
              "grid place-items-center size-6 rounded-full shrink-0 " +
              (i <= index ? "bg-blue-600 text-white" : "bg-slate-100")
            }
          >
            {i < index ? <Check size={14} /> : i + 1}
          </span>
          {s === "DOCS_CHECKED" ? "Documents checked" : stages[s]}
        </li>
      ))}
    </ol>
  );
}
