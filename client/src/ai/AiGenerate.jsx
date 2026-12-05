import { useState } from "react";
import { Sparkles, Wand2 } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../api";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Select, TextArea } from "../ui/Fields";
import { SuggestionList } from "./SuggestionList";

export function AiGenerateDialog({ onClose, boardId, columns, onAdd }) {
  const [goal, setGoal] = useState("");
  const [count, setCount] = useState("5");
  const [columnId, setColumnId] = useState(columns[0]?.id ?? "");
  const [suggestions, setSuggestions] = useState(null);
  const [busy, setBusy] = useState(false);

  async function generate(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const { tasks } = await api.ai.generate(boardId, { goal: goal.trim(), count: Number(count) });
      setSuggestions(tasks);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} size="lg" title="Generate tasks with AI" description="Describe a goal and get a prioritised backlog.">
      {suggestions ? (
        <div className="space-y-3">
          <button type="button" onClick={() => setSuggestions(null)} className="text-sm text-brand-600 hover:underline">
            ← Change goal
          </button>
          <SuggestionList
            key={suggestions.map((s) => s.title).join("|")}
            items={suggestions}
            onAdd={async (picked) => {
              await onAdd(columnId || columns[0].id, picked);
              toast.success(`Added ${picked.length} task(s)`);
              onClose();
            }}
          />
        </div>
      ) : (
        <form onSubmit={generate} className="space-y-4">
          <TextArea
            label="Goal"
            required
            rows={3}
            maxLength={500}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="e.g. Launch a referral programme for our mobile app"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Number of tasks" value={count} onChange={(e) => setCount(e.target.value)}>
              {[3, 5, 8].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </Select>
            <Select label="Add to column" value={columnId} onChange={(e) => setColumnId(e.target.value)}>
              {columns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" loading={busy} disabled={goal.trim().length < 3} className="w-full justify-center">
            {!busy && <Wand2 className="size-4" />} {busy ? "Thinking…" : "Generate"}
          </Button>
        </form>
      )}
    </Dialog>
  );
}

export function AiBreakdown({ boardId, task, onAdd }) {
  const [items, setItems] = useState(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const { subtasks } = await api.ai.breakdown(boardId, { task_id: task.id });
      setItems(subtasks);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-dashed border-brand-200 bg-brand-50/40 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-medium text-brand-700">
          <Sparkles className="size-4" /> Break this task down
        </p>
        <Button size="sm" variant="secondary" loading={busy} onClick={run}>
          {items ? "Regenerate" : "Suggest subtasks"}
        </Button>
      </div>
      {items && (
        <div className="mt-3">
          <SuggestionList
            key={items.map((s) => s.title).join("|")}
            items={items}
            onAdd={async (picked) => {
              await onAdd(task.column_id, picked);
              toast.success(`Added ${picked.length} subtask(s)`);
              setItems(null);
            }}
          />
        </div>
      )}
    </div>
  );
}
