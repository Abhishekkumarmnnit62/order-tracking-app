import { createRoot } from "react-dom/client";
import {
  Files,
  LayoutDashboard,
  ListOrdered,
  Search,
  CalendarDays,
} from "lucide-react";
import { Dashboard } from "./pages/Dashboard";
import { Details } from "./pages/Details";
import { Priority } from "./pages/Priority";
import { Track } from "./pages/Track";
import { date } from "./components/shared";
import { useLoad } from "./hooks/useLoad";
import { api } from "./services/api";
import "./style.css";
const path = location.pathname.replace(/\/$/, "") || "/";
const detail = path.match(/^\/orders\/(\d+)$/);
function Brand() {
  return (
    <div className="flex gap-2 items-center font-semibold text-xl tracking-tight text-white">
      <span className="rounded-lg bg-blue-600 p-2">
        <Files size={21} />
      </span>
      PaperTrail
    </div>
  );
}
function App() {
  const { data } = useLoad(() =>
    path === "/track"
      ? Promise.resolve(undefined)
      : api<{ today: string }>("health"),
  );
  if (path === "/track")
    return (
      <>
        <header className="bg-[#101e38] py-4 px-6">
          <Brand />
        </header>
        <main className="p-5 sm:py-14">
          <Track />
        </main>
      </>
    );
  return (
    <div className="lg:flex min-h-screen">
      <aside className="bg-[#101e38] p-4 lg:py-7 lg:w-56 shrink-0">
        <div className="pl-2">
          <Brand />
        </div>
        <nav className="flex flex-wrap lg:grid gap-1 mt-4 lg:mt-12">
          {(
            [
              ["/", LayoutDashboard, "Dashboard"],
              ["/priority", ListOrdered, "Priority queue"],
              ["/track", Search, "Customer tracking"],
            ] as const
          ).map(([url, Icon, label]) => (
            <a
              key={url}
              href={url}
              className={
                "flex items-center gap-3 p-3 rounded-lg text-sm hover:no-underline " +
                (path === url || (detail && url === "/")
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:bg-white/10")
              }
            >
              <Icon size={18} />
              {label}
            </a>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="bg-white border-b flex justify-between p-5 md:px-8 text-slate-600">
          <strong>Operations</strong>
          {data && (
            <span className="flex gap-2 items-center">
              <CalendarDays size={16} />
              {date(data.today, true)}
            </span>
          )}
        </header>
        <main className="p-4 md:p-8 space-y-6 max-w-[1600px] mx-auto">
          {detail ? (
            <Details id={detail[1]} />
          ) : path === "/priority" ? (
            <Priority />
          ) : path === "/" ? (
            <Dashboard />
          ) : (
            <a href="/">Return to dashboard</a>
          )}
        </main>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
