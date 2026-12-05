import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, FileText, History, Plus, Settings2, Sparkles, UserPlus } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../auth/useAuth";
import { useBoardData } from "../boards/useBoardData";
import { KanbanView } from "../boards/KanbanView";
import { TaskDialog } from "../boards/TaskDialog";
import { MembersDialog } from "../boards/MembersDialog";
import { ActivityPanel } from "../boards/ActivityPanel";
import { BoardSettingsDialog } from "../boards/BoardSettingsDialog";
import { AiBreakdown, AiGenerateDialog } from "../ai/AiGenerate";
import { AiSummaryDialog } from "../ai/AiSummaryDialog";
import { AvatarStack } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { EmptyState, PageLoader } from "../ui/Feedback";
import { canManage } from "../lib/constants";

function AddColumn({ onAdd }) {
  const [name, setName] = useState("");
  const [open, setOpen] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await onAdd(name.trim());
      setName("");
      setOpen(false);
    } catch (err) {
      toast.error(err.message);
    }
  }

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="flex h-11 w-72 shrink-0 items-center gap-2 rounded-2xl border border-dashed border-slate-300 px-4 text-sm text-slate-500 hover:border-brand-300 hover:text-brand-600">
        <Plus className="size-4" /> Add column
      </button>
    );

  return (
    <form onSubmit={submit} className="w-72 shrink-0 space-y-2 rounded-2xl bg-slate-100 p-3">
      <input
        autoFocus
        aria-label="Column name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Column name"
        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm">Add</Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}

function LiveViewers({ viewers, meId }) {
  const others = viewers.filter((v) => v.id !== meId);
  if (!others.length) return null;
  const names = others.map((v) => v.name).join(", ");
  return (
    <div className="flex items-center gap-2 rounded-full bg-emerald-50 py-1 pl-2 pr-1 text-xs font-medium text-emerald-700" title={`Also viewing: ${names}`}>
      <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
      <span className="sr-only">Also viewing: {names}</span>
      <span aria-hidden>Live</span>
      <AvatarStack users={others} max={3} />
    </div>
  );
}

export default function BoardPage() {
  const { boardId } = useParams();
  const { user } = useAuth();
  const { board, columns, tasks, members, viewers, loading, error, actions } = useBoardData(boardId);
  const membersById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const [openTaskId, setOpenTaskId] = useState(null);
  const [panel, setPanel] = useState(null);
  const openTask = tasks.find((t) => t.id === openTaskId);

  if (loading) return <PageLoader />;
  if (error || !board)
    return (
      <div className="p-8">
        <EmptyState title="Board unavailable" action={<Link to="/dashboard" className="text-sm font-medium text-brand-600">Back to dashboard</Link>}>
          {error || "This board doesn't exist or you no longer have access."}
        </EmptyState>
      </div>
    );

  const manager = canManage(board.role);

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-6 py-4">
        <Link to="/dashboard" aria-label="Back" className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
          <ArrowLeft className="size-4" />
        </Link>
        <span className="size-3 rounded-full" style={{ backgroundColor: board.color }} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold text-slate-900">{board.name}</h1>
          {board.description && <p className="truncate text-sm text-slate-500">{board.description}</p>}
        </div>
        <LiveViewers viewers={viewers} meId={user.id} />
        <AvatarStack users={members} max={5} size="sm" />
        <Button size="sm" onClick={() => setPanel("ai")} disabled={!columns.length}>
          <Sparkles className="size-4" /> AI tasks
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setPanel("summary")}>
          <FileText className="size-4" /> Summary
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setPanel("members")}>
          <UserPlus className="size-4" /> Share
        </Button>
        <Button variant={panel === "activity" ? "primary" : "secondary"} size="sm" onClick={() => setPanel(panel === "activity" ? null : "activity")}>
          <History className="size-4" /> Activity
        </Button>
        {manager && (
          <Button variant="ghost" size="icon" aria-label="Board settings" onClick={() => setPanel("settings")}>
            <Settings2 className="size-4" />
          </Button>
        )}
      </header>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 items-start gap-4 overflow-x-auto p-6">
          <KanbanView columns={columns} tasks={tasks} membersById={membersById} canManage={manager} actions={actions} onOpenTask={(t) => setOpenTaskId(t.id)} />
          {manager && <AddColumn onAdd={actions.addColumn} />}
        </div>
        {panel === "activity" && <ActivityPanel boardId={board.id} version={tasks} onClose={() => setPanel(null)} />}
      </div>

      {openTask && (
        <TaskDialog
          key={openTask.id}
          task={openTask}
          columns={columns}
          members={members}
          actions={actions}
          onClose={() => setOpenTaskId(null)}
          extra={<AiBreakdown boardId={board.id} task={openTask} onAdd={actions.addTasks} />}
        />
      )}
      <MembersDialog
        open={panel === "members"}
        onClose={() => setPanel(null)}
        board={board}
        members={members}
        currentUserId={user.id}
        onChanged={actions.reload}
      />
      {panel === "ai" && <AiGenerateDialog onClose={() => setPanel(null)} boardId={board.id} columns={columns} onAdd={actions.addTasks} />}
      {panel === "summary" && <AiSummaryDialog boardId={board.id} onClose={() => setPanel(null)} />}
      {panel === "settings" && <BoardSettingsDialog open onClose={() => setPanel(null)} board={board} onSave={actions.updateBoard} />}
    </div>
  );
}
