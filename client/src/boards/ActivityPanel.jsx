import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { api } from "../api";
import { ActivityList } from "./ActivityList";
import { Spinner } from "../ui/Feedback";

export function ActivityPanel({ boardId, version, onClose }) {
  const [items, setItems] = useState(null);

  useEffect(() => {
    api.boards.activity(boardId).then(({ activity }) => setItems(activity), () => setItems([]));
  }, [boardId, version]);

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-slate-200 bg-white">
      <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h2 className="text-sm font-semibold">Activity</h2>
        <button aria-label="Close activity" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
          <X className="size-4" />
        </button>
      </header>
      <div className="flex-1 overflow-y-auto p-4">{items ? <ActivityList items={items} /> : <Spinner className="mx-auto" />}</div>
    </aside>
  );
}
