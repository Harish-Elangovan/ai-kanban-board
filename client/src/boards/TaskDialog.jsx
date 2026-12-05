import { useState } from "react";
import { Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { Select, TextArea, TextInput } from "../ui/Fields";
import { PRIORITIES } from "../lib/constants";

const toForm = (task) => ({
  title: task.title,
  description: task.description ?? "",
  priority: task.priority,
  due_date: task.due_date?.slice(0, 10) ?? "",
  assignee_id: task.assignee_id ?? "",
  column_id: task.column_id,
});

export function TaskDialog({ task, columns, members, actions, onClose, extra }) {
  const [form, setForm] = useState(() => toForm(task));
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    if (!form.title.trim()) return;
    setBusy(true);
    try {
      await actions.updateTask(task.id, {
        title: form.title.trim(),
        description: form.description,
        priority: form.priority,
        due_date: form.due_date || null,
        assignee_id: form.assignee_id || null,
      });
      if (form.column_id !== task.column_id) {
        actions.moveTask(task.id, form.column_id, Number.MAX_SAFE_INTEGER);
      }
      toast.success("Task saved");
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title="Edit task" size="lg">
      <form onSubmit={save} className="space-y-4">
        <TextInput label="Title" required maxLength={200} value={form.title} onChange={set("title")} />
        <TextArea label="Description" rows={5} value={form.description} onChange={set("description")} placeholder="Add more detail…" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Status" value={form.column_id} onChange={set("column_id")}>
            {columns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select label="Priority" value={form.priority} onChange={set("priority")}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p[0].toUpperCase() + p.slice(1)}
              </option>
            ))}
          </Select>
          <Select label="Assignee" value={form.assignee_id} onChange={set("assignee_id")}>
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
          <TextInput label="Due date" type="date" value={form.due_date} onChange={set("due_date")} />
        </div>

        {extra}

        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <Button variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => setConfirming(true)}>
            <Trash2 className="size-4" /> Delete
          </Button>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Save changes
            </Button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Delete this task?"
        message={`"${task.title}" will be removed permanently.`}
        onConfirm={async () => {
          await actions.deleteTask(task.id);
          toast.success("Task deleted");
          onClose();
        }}
      />
    </Dialog>
  );
}
