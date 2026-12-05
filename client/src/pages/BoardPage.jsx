import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Plus } from "lucide-react";
import toast from "react-hot-toast";
import { useBoardData } from "../boards/useBoardData";
import { KanbanView } from "../boards/KanbanView";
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

export default function BoardPage() {
  const { boardId } = useParams();
  const { board, columns, tasks, members, loading, error, actions } = useBoardData(boardId);
  const membersById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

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
        <AvatarStack users={members} max={5} size="sm" />
      </header>

      <div className="flex min-h-0 flex-1 items-start gap-4 overflow-x-auto p-6">
        <KanbanView columns={columns} tasks={tasks} membersById={membersById} canManage={manager} actions={actions} />
        {manager && <AddColumn onAdd={actions.addColumn} />}
      </div>
    </div>
  );
}
