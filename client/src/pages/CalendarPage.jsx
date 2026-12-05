import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../api";
import { Page, PageHeader } from "../layout/Page";
import { Button } from "../ui/Button";
import { PageLoader } from "../ui/Feedback";
import { groupByDate, monthGrid } from "../lib/calendar";
import { cn, todayISO } from "../lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function CalendarPage() {
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState("");
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  useEffect(() => {
    api.tasks.mine().then((r) => setTasks(r.tasks), (err) => setError(err.message));
  }, []);

  const byDate = useMemo(() => groupByDate(tasks ?? []), [tasks]);
  const days = monthGrid(cursor.year, cursor.month);
  const monthKey = `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}`;
  const today = todayISO();
  const title = new Date(cursor.year, cursor.month, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const shift = (delta) =>
    setCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  if (!tasks && !error) return <PageLoader />;

  return (
    <Page>
      <PageHeader
        eyebrow="Schedule"
        title={title}
        description="Tasks with due dates across your boards."
        actions={
          <>
            <Button variant="secondary" size="icon" aria-label="Previous month" onClick={() => shift(-1)}>
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const d = new Date();
                setCursor({ year: d.getFullYear(), month: d.getMonth() });
              }}
            >
              Today
            </Button>
            <Button variant="secondary" size="icon" aria-label="Next month" onClick={() => shift(1)}>
              <ChevronRight className="size-4" />
            </Button>
          </>
        }
      />
      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      <div className="overflow-x-auto">
        <div className="grid min-w-[700px] grid-cols-7 overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 gap-px">
          {WEEKDAYS.map((d) => (
            <div key={d} className="bg-slate-50 px-2 py-2 text-center text-xs font-semibold uppercase text-slate-500">
              {d}
            </div>
          ))}
          {days.map((iso) => {
            const items = byDate.get(iso) ?? [];
            const inMonth = iso.startsWith(monthKey);
            return (
              <div key={iso} data-date={iso} className={cn("min-h-28 bg-white p-1.5", !inMonth && "bg-slate-50/70")}>
                <span
                  className={cn(
                    "inline-grid size-6 place-items-center rounded-full text-xs",
                    iso === today ? "bg-brand-600 font-semibold text-white" : inMonth ? "text-slate-700" : "text-slate-400"
                  )}
                >
                  {Number(iso.slice(8))}
                </span>
                <ul className="mt-1 space-y-1">
                  {items.slice(0, 3).map((t) => (
                    <li key={t.id}>
                      <Link
                        to={`/boards/${t.board_id}`}
                        title={`${t.title} · ${t.board_name}`}
                        className={cn("block truncate rounded px-1.5 py-0.5 text-xs text-white", t.is_done && "line-through opacity-60")}
                        style={{ backgroundColor: t.board_color }}
                      >
                        {t.title}
                      </Link>
                    </li>
                  ))}
                  {items.length > 3 && <li className="px-1.5 text-xs text-slate-500">+{items.length - 3} more</li>}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </Page>
  );
}
