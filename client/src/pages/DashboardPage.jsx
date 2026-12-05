import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, KanbanSquare, ListChecks, Plus, UserCheck } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth/useAuth";
import { useBoards } from "../boards/useBoards";
import { ActivityList } from "../boards/ActivityList";
import { Page, PageHeader } from "../layout/Page";
import { AvatarStack } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { EmptyState, PageLoader, Pill } from "../ui/Feedback";

function Stat({ icon: Icon, label, value, tone }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{label}</p>
        <Icon className={`size-5 ${tone}`} />
      </div>
      <p className="mt-3 text-3xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function BoardCard({ board }) {
  const pct = board.task_count ? Math.round((board.done_count / board.task_count) * 100) : 0;
  return (
    <Link to={`/boards/${board.id}`} className="group block rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-200 hover:shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: board.color }} />
          <h3 className="truncate font-semibold text-slate-900 group-hover:text-brand-700">{board.name}</h3>
        </div>
        {board.role !== "owner" && <Pill className="bg-slate-100 text-slate-600">Shared</Pill>}
      </div>
      <p className="mt-1 line-clamp-1 h-5 text-sm text-slate-500">{board.description}</p>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: board.color }} />
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
        <span>
          {board.done_count}/{board.task_count} done
        </span>
        <AvatarStack users={board.members} />
      </div>
    </Link>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { boards, openNewBoard } = useBoards();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  // Re-fetch whenever the boards list changes (e.g. a board was created).
  useEffect(() => {
    api.dashboard().then(setData, (err) => setError(err.message));
  }, [boards]);

  if (error) return <Page><EmptyState icon={AlertTriangle} title="Couldn't load the dashboard">{error}</EmptyState></Page>;
  if (!data) return <PageLoader />;
  const { stats } = data;

  return (
    <Page>
      <PageHeader
        eyebrow="Overview"
        title={`Hi, ${user.name.split(" ")[0]}`}
        description="Here's what's happening across your boards."
        actions={
          <Button onClick={openNewBoard}>
            <Plus className="size-4" /> New board
          </Button>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat icon={KanbanSquare} label="Boards" value={stats.boards} tone="text-brand-600" />
        <Stat icon={ListChecks} label="Tasks" value={stats.tasks} tone="text-sky-600" />
        <Stat icon={CheckCircle2} label="Completed" value={stats.completed} tone="text-emerald-600" />
        <Stat icon={AlertTriangle} label="Overdue" value={stats.overdue} tone="text-rose-600" />
        <Stat icon={UserCheck} label="Assigned to me" value={stats.assigned_to_me} tone="text-amber-600" />
      </section>

      <div className="grid gap-8 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="mb-3 font-semibold text-slate-900">Your boards</h2>
          {data.boards.length ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {data.boards.map((b) => (
                <BoardCard key={b.id} board={b} />
              ))}
            </div>
          ) : (
            <EmptyState icon={KanbanSquare} title="No boards yet" action={<Button onClick={openNewBoard}>Create your first board</Button>}>
              Boards hold your columns and tasks. Create one to get started.
            </EmptyState>
          )}
        </section>
        <section>
          <h2 className="mb-3 font-semibold text-slate-900">Recent activity</h2>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <ActivityList items={data.activity} showBoard />
          </div>
        </section>
      </div>
    </Page>
  );
}
