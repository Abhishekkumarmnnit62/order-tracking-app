import { useState, FormEvent } from "react";
import { api, message, PublicOrder } from "../services/api";
import { Progress, services, date } from "../components/shared";
const descriptions = {
  RECEIVED: "We received your request and will check your documents.",
  DOCS_CHECKED: "We checked your documents and are preparing your application.",
  SUBMITTED: "Your application is with the issuing authority for review.",
  ISSUED: "Your document has been issued and is ready for delivery.",
  DELIVERED: "Your document has been delivered.",
  ON_HOLD: "Your application is paused. Please contact support for next steps.",
};
export function Track() {
  const [order, setOrder] = useState<PublicOrder>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setOrder(undefined);
    setError("");
    setBusy(true);
    try {
      setOrder(
        await api<PublicOrder>(
          "track",
          Object.fromEntries(new FormData(e.currentTarget)),
        ),
      );
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1>Track your order</h1>
      <p>
        Enter your order reference and the email address used for your request.
      </p>
      <form
        className="box"
        onSubmit={submit}
        onChange={() => {
          setError("");
          setOrder(undefined);
        }}
      >
        <label>
          Order reference
          <input
            name="reference"
            placeholder="PT-1234"
            required
            readOnly={busy}
          />
        </label>
        <label>
          Registered email
          <input type="email" name="email" required readOnly={busy} />
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "Checking…" : "Track order"}
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
      {order && (
        <section className="box" aria-live="polite">
          <h2>
            {order.reference} · {services[order.service]}
          </h2>
          <Progress stage={order.progress ?? order.stage} />
          <p>{descriptions[order.stage]}</p>
          <p>
            Target completion · <strong>{date(order.due, true)}</strong>
          </p>
        </section>
      )}
    </div>
  );
}
