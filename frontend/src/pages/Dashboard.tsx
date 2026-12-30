import { useState } from "react";
import {
  Search,
  TriangleAlert,
  ArrowRight,
  Layers,
  FolderOpen,
  CircleAlert,
  Clock3,
  PauseCircle,
  CheckCircle2,
} from "lucide-react";
import { api, Order } from "../services/api";
import { useLoad } from "../hooks/useLoad";
import {
  Badge,
  date,
  Feedback,
  risks,
  services,
  stages,
} from "../components/shared";
function Filter({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: Record<string, string>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <select
      aria-label={name}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">All {name}</option>
      {Object.entries(options).map(([key, label]) => (
        <option key={key} value={key}>
          {label}
        </option>
      ))}
    </select>
  );
}
export function Dashboard() {
  const { data, error } = useLoad(() => api<Order[]>("orders"));
  const [stage, setStage] = useState(""),
    [risk, setRisk] = useState(""),
    [service, setService] = useState(""),
    [search, setSearch] = useState("");
  if (!data) return <Feedback error={error} />;
  const rows = data.filter(
    (o) =>
      (!stage || o.stage === stage) &&
      (!risk || o.risk === risk) &&
      (!service || o.service === service) &&
      [o.customerName, o.reference, o.email].some((s) =>
        s.toLowerCase().includes(search.trim().toLowerCase()),
      ),
  );
  const delivered = data.filter((o) => o.stage === "DELIVERED").length;
  const metrics = [
    ["Total orders", data.length, Layers, "text-slate-600"],
    ["Open", data.length - delivered, FolderOpen, "text-blue-600"],
    [
      "Late",
      data.filter((o) => o.risk === "LATE").length,
      CircleAlert,
      "text-rose-600",
    ],
    [
      "At risk",
      data.filter((o) => o.risk === "AT_RISK").length,
      Clock3,
      "text-amber-600",
    ],
    [
      "On hold",
      data.filter((o) => o.stage === "ON_HOLD").length,
      PauseCircle,
      "text-violet-600",
    ],
    ["Delivered", delivered, CheckCircle2, "text-emerald-600"],
  ] as const;
  return (
    <>
      <h1>Operations dashboard</h1>
      <section className="panel grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 py-2">
        {metrics.map(([label, value, Icon, color]) => (
          <div key={label} className="px-5 my-3 border-r last:border-0">
            <div className="flex gap-2 items-center text-slate-600 font-medium">
              <Icon size={17} className={color} />
              {label}
            </div>
            <strong className="block text-3xl mt-2">{value}</strong>
          </div>
        ))}
      </section>
      <section className="panel overflow-hidden">
        <div className="p-5 flex gap-3 flex-wrap items-center">
          <h2 className="mr-auto">
            Orders{" "}
            <span className="text-slate-500 text-sm">({rows.length})</span>
          </h2>
          <label className="relative w-full sm:w-auto">
            <Search
              size={17}
              className="absolute top-3 left-3 text-slate-400"
            />
            <input
              type="search"
              aria-label="Search orders"
              className="pl-9 w-full"
              placeholder="Search orders or customers"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <Filter
            name="stages"
            options={stages}
            value={stage}
            onChange={setStage}
          />
          <Filter
            name="services"
            options={services}
            value={service}
            onChange={setService}
          />
          <Filter
            name="risks"
            options={risks}
            value={risk}
            onChange={setRisk}
          />
          {(search || stage || risk || service) && (
            <button
              onClick={() => {
                setStage("");
                setRisk("");
                setService("");
                setSearch("");
              }}
            >
              Clear
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                {[
                  "Reference",
                  "Customer",
                  "Service",
                  "Received",
                  "Stage",
                  "Due date",
                  "Needed by",
                  "Risk",
                  "Action",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td>
                    <a href={"/orders/" + o.id}>{o.reference}</a>{" "}
                    {o.warnings.length > 0 && (
                      <span title={o.warnings.join(", ")}>
                        <TriangleAlert
                          aria-label={o.warnings.join(", ")}
                          size={15}
                          className="inline text-amber-600"
                        />
                      </span>
                    )}
                  </td>
                  <td className="font-medium">{o.customerName}</td>
                  <td>{services[o.service]}</td>
                  <td>{date(o.receivedOn)}</td>
                  <td
                    className={
                      o.stage === "ON_HOLD" ? "text-violet-700 font-medium" : ""
                    }
                  >
                    {stages[o.stage]}
                  </td>
                  <td className="font-semibold">{date(o.due)}</td>
                  <td>{date(o.neededBy)}</td>
                  <td>
                    <Badge risk={o.risk} />
                  </td>
                  <td>
                    <a
                      className="flex items-center gap-1"
                      href={"/orders/" + o.id}
                    >
                      {o.stage === "DELIVERED" ? "View" : "Manage"}
                      <ArrowRight size={14} />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && (
          <p className="text-center p-10">
            No matching orders. Try clearing your filters.
          </p>
        )}
      </section>
    </>
  );
}
