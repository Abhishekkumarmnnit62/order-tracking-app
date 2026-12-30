import { api, Queue } from "../services/api";
import { useLoad } from "../hooks/useLoad";
import {
  Badge,
  date,
  Feedback,
  services,
  stages,
  Warnings,
} from "../components/shared";
export function Priority() {
  const { data, error } = useLoad(() => api<Queue>("orders/priority"));
  if (!data) return <Feedback error={error} />;
  return (
    <>
      <h1>Today’s priority queue</h1>
      <p>
        Up to 10 open orders, ranked by the earlier of service and customer
        deadlines. Longer waits break ties.
      </p>
      {[data.queue, data.holds].map((rows, i) => (
        <section key={i} className="panel">
          <h2 className="p-5">
            {i ? "Hold review" : "Recommended orders"} ({rows.length})
          </h2>
          {!rows.length && <p className="p-5">No orders in this queue.</p>}
          {rows.map((o, index) => (
            <article
              key={o.id}
              className="border-t flex items-center gap-4 flex-wrap p-4"
            >
              <span className="text-slate-500 w-5 text-center">
                {i ? "Ⅱ" : index + 1}
              </span>
              <div className="w-60">
                <a href={"/orders/" + o.id}>
                  {o.reference} · {o.customerName}
                </a>
                <p>
                  {services[o.service]} · {stages[o.stage]}
                </p>
              </div>
              <div className="flex-1 min-w-52 break-words">
                <p>{o.reason}</p>
                {o.holdReason}
                <Warnings order={o} />
              </div>
              <span>Due {date(o.due)}</span>
              <Badge risk={o.risk} />
            </article>
          ))}
        </section>
      ))}
    </>
  );
}
