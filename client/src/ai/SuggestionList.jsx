import { useState } from "react";
import { Sparkles } from "lucide-react";
import toast from "react-hot-toast";
import { PriorityPill } from "../ui/Feedback";
import { cn } from "../lib/utils";

// Checkbox list of AI suggestions; every item starts selected.
export function SuggestionList({ items, onAdd, addLabel = "Add" }) {
  const [selected, setSelected] = useState(() => new Set(items.map((_, i) => i)));
  const [busy, setBusy] = useState(false);

  const toggle = (i) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  async function add() {
    setBusy(true);
    try {
      await onAdd(items.filter((_, i) => selected.has(i)));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <ul className="max-h-80 space-y-2 overflow-y-auto">
        {items.map((item, i) => (
          <li key={i}>
            <label className={cn("flex cursor-pointer gap-3 rounded-lg border p-3", selected.has(i) ? "border-brand-200 bg-brand-50/50" : "border-slate-200")}>
              <input type="checkbox" checked={selected.has(i)} onChange={() => toggle(i)} className="mt-0.5 accent-brand-600" />
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium text-slate-800">{item.title}</span>
                  <PriorityPill priority={item.priority} />
                </span>
                {item.description && <span className="mt-1 block text-xs text-slate-500">{item.description}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={!selected.size || busy}
        onClick={add}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
      >
        <Sparkles className="size-4" /> {addLabel} {selected.size} task{selected.size === 1 ? "" : "s"}
      </button>
    </div>
  );
}
