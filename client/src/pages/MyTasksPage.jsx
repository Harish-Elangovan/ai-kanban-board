import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, CheckCircle2, ListTodo } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth/useAuth";
import { Page, PageHeader } from "../layout/Page";
import { Avatar } from "../ui/Avatar";
import { EmptyState, PageLoader, PriorityPill } from "../ui/Feedback";
import { cn, formatDate, isOverdue } from "../lib/utils";

const PRIORITY_RANK = { urgent: 0, high: 1, medium: 2, low: 3 };

function Toggle({ value, onChange, options }) {
  return (
    <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm">
      {options.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={cn("rounded-md px-3 py-1.5", value === key ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-50")}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default function MyTasksPage() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState("");
  const [scope, setScope] = useState("mine");
  const [status, setStatus] = useState("open");

  useEffect(() => {
    api.tasks.mine().then((r) => setTasks(r.tasks), (err) => setError(err.message));
  }, []);

  const visible = useMemo(() => {
    if (!tasks) return [];
    return tasks
      .filter((t) => scope === "all" || t.assignee_id === user.id)
      .filter((t) => (status === "open" ? !t.is_done : t.is_done))
      .sort(
        (a, b) =>
          (a.due_date || "9999").localeCompare(b.due_date || "9999") || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
      );
  }, [tasks, scope, status, user.id]);

  if (!tasks && !error) return <PageLoader />;

  return (
    <Page>
      <PageHeader
        eyebrow="Focus"
        title="My tasks"
        description="Everything on your plate across all boards."
        actions={
          <>
            <Toggle value={scope} onChange={setScope} options={[["mine", "Assigned to me"], ["all", "All boards"]]} />
            <Toggle value={status} onChange={setStatus} options={[["open", "Open"], ["done", "Done"]]} />
          </>
        }
      />
      {error ? (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
      ) : visible.length === 0 ? (
        <EmptyState icon={status === "open" ? CheckCircle2 : ListTodo} title={status === "open" ? "Nothing open" : "Nothing done yet"}>
          {status === "open" ? "You're all caught up." : "Completed tasks will show up here."}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {visible.map((t) => (
            <li key={t.id}>
              <Link to={`/boards/${t.board_id}`} className="flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-slate-50">
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: t.board_color }} />
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate text-sm font-medium", t.is_done ? "text-slate-400 line-through" : "text-slate-800")}>{t.title}</p>
                  <p className="truncate text-xs text-slate-500">
                    {t.board_name} · {t.column_name}
                  </p>
                </div>
                {t.due_date && (
                  <span className={cn("flex items-center gap-1 text-xs", !t.is_done && isOverdue(t.due_date) ? "font-medium text-rose-600" : "text-slate-500")}>
                    <CalendarDays className="size-3.5" /> {formatDate(t.due_date)}
                  </span>
                )}
                <PriorityPill priority={t.priority} />
                {t.assignee ? <Avatar user={t.assignee} size="xs" /> : <span className="size-6" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
