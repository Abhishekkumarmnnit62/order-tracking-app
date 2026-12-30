import { FormEvent, useState } from "react";
import { api, Order, HistoryItem, message } from "../services/api";
import { useLoad } from "../hooks/useLoad";
import {
  Badge,
  date,
  Feedback,
  services,
  stages,
  flow,
  Progress,
  Warnings,
} from "../components/shared";
function Actions({ order, reload }: { order: Order; reload: () => void }) {
  const [operator, setName] = useState(""),
    [reason, setReason] = useState(""),
    [holding, setHolding] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const held = order.stage === "ON_HOLD";
  const action = holding ? "hold" : held ? "resume" : "advance";
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("orders/" + order.id + "/" + action, {
        operator,
        version: order.version,
        reason: holding ? reason : undefined,
      });
      reload();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="box" onSubmit={submit}>
      <h2>Update order</h2>
      <label>
        Operator name
        <input
          required
          maxLength={500}
          value={operator}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {holding && (
        <label>
          Hold reason
          <input
            required
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
      )}
      <div className="flex gap-2 flex-wrap">
        <button
          className="primary"
          disabled={busy || !operator.trim() || (holding && !reason.trim())}
        >
          {holding
            ? "Confirm hold"
            : held
              ? "Resume order"
              : "Advance to " + stages[flow[flow.indexOf(order.stage) + 1]]}
        </button>
        {!held && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setHolding(!holding)}
          >
            {holding ? "Cancel" : "Place on hold"}
          </button>
        )}
      </div>
      {error && (
        <p role="alert">
          {error} <a href="">Reload</a>
        </p>
      )}
    </form>
  );
}
export function Details({ id }: { id: string }) {
  const path = "orders/" + id;
  const { data, error, reload } = useLoad(() =>
    Promise.all([api<Order>(path), api<HistoryItem[]>(path + "/history")]),
  );
  if (!data) return <Feedback error={error} />;
  const [o, events] = data;
  return (
    <>
      <a href="/">← All orders</a>
      <div className="flex items-center gap-4">
        <h1>{o.reference}</h1>
        <Badge risk={o.risk} />
      </div>
      <section className="box">
        <h2>{services[o.service]}</h2>
        <Progress stage={o.heldFrom ?? o.stage} />
        <dl className="grid sm:grid-cols-3 gap-5">
          {Object.entries({
            Customer: o.customerName,
            Email: o.email,
            Received: date(o.receivedOn, true),
            "Service due": date(o.due, true),
            "Needed by": date(o.neededBy, true),
            "Current stage":
              stages[o.stage] + " since " + date(o.stageSince, true),
          }).map(([k, v]) => (
            <div key={k}>
              <dt className="text-slate-500">{k}</dt>
              <dd className="font-medium break-words">{v}</dd>
            </div>
          ))}
        </dl>
        {o.holdReason && (
          <p className="text-violet-800 break-words">
            On hold · {o.holdReason}
          </p>
        )}
        <Warnings order={o} />
      </section>
      <div className="grid lg:grid-cols-2 gap-5 items-start">
        {o.stage !== "DELIVERED" && <Actions order={o} reload={reload} />}
        <section className="box">
          <h2>Order history</h2>
          {events.map((event) => (
            <div
              className="border-l-2 border-blue-400 pl-4 break-words"
              key={event.id}
            >
              <strong>
                {stages[event.previousStage]} → {stages[event.newStage]}
              </strong>
              <p>
                {event.changedBy} · {new Date(event.changedAt).toLocaleString()}
              </p>
              {event.reason}
            </div>
          ))}
          <p className="text-slate-500">
            History begins with changes made after import.
          </p>
        </section>
      </div>
    </>
  );
}
