import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { TaskCard } from "./TaskCard";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { cn } from "../lib/utils";

function QuickAdd({ onAdd }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");

  async function submit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await onAdd(title.trim());
      setTitle("");
    } catch (err) {
      toast.error(err.message);
    }
  }

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-slate-500 hover:bg-slate-200/60 hover:text-slate-700">
        <Plus className="size-4" /> Add task
      </button>
    );

  return (
    <form onSubmit={submit}>
      <input
        autoFocus
        aria-label="New task title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => !title && setOpen(false)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        placeholder="Task title, then Enter"
        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
      />
    </form>
  );
}

export function ColumnLane({ column, tasks, membersById, canManage, onOpenTask, onAddTask, onRename, onDelete }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id, data: { type: "column", columnId: column.id } });
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(column.name);
  const [confirming, setConfirming] = useState(false);

  async function saveName() {
    setEditing(false);
    if (name.trim() && name.trim() !== column.name) {
      try {
        await onRename(name.trim());
      } catch (err) {
        toast.error(err.message);
        setName(column.name);
      }
    } else setName(column.name);
  }

  return (
    <section aria-label={column.name} className="flex max-h-full w-72 shrink-0 flex-col rounded-2xl bg-slate-100/80">
      <header className="flex items-center gap-2 px-3 pb-2 pt-3">
        {editing ? (
          <input
            autoFocus
            aria-label="Column name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            className="flex-1 rounded border border-brand-500 bg-white px-2 py-0.5 text-sm font-semibold focus:outline-none"
          />
        ) : (
          <h3 className="flex-1 truncate text-sm font-semibold text-slate-700">{column.name}</h3>
        )}
        <span className="rounded-full bg-white px-2 text-xs font-medium text-slate-500">{tasks.length}</span>
        {canManage && (
          <div className="relative">
            <button aria-label={`${column.name} options`} onClick={() => setMenu((m) => !m)} className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-600">
              <MoreHorizontal className="size-4" />
            </button>
            {menu && (
              <div className="absolute right-0 z-10 mt-1 w-36 rounded-lg border border-slate-200 bg-white py-1 shadow-lg" onMouseLeave={() => setMenu(false)}>
                <button className="flex w-full items-center gap-2 px-3 py-1.5 text-sm hover:bg-slate-50" onClick={() => { setMenu(false); setEditing(true); }}>
                  <Pencil className="size-3.5" /> Rename
                </button>
                <button className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-rose-600 hover:bg-rose-50" onClick={() => { setMenu(false); setConfirming(true); }}>
                  <Trash2 className="size-3.5" /> Delete
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className={cn("min-h-16 flex-1 space-y-2 overflow-y-auto px-2 pb-2 transition-colors", isOver && "rounded-xl bg-brand-50/70")}>
          {tasks.map((t) => (
            <TaskCard key={t.id} task={t} assignee={membersById.get(t.assignee_id)} onOpen={onOpenTask} />
          ))}
        </ul>
      </SortableContext>

      <div className="px-2 pb-2">
        <QuickAdd onAdd={onAddTask} />
      </div>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={onDelete}
        title={`Delete "${column.name}"?`}
        message={`This also deletes the ${tasks.length} task(s) in this column.`}
      />
    </section>
  );
}
