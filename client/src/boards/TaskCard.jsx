import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarDays } from "lucide-react";
import { Avatar } from "../ui/Avatar";
import { PriorityPill } from "../ui/Feedback";
import { cn, formatDate, isOverdue } from "../lib/utils";

export function TaskCardBody({ task, assignee, overlay }) {
  const overdue = isOverdue(task.due_date);
  return (
    <div className={cn("rounded-xl border border-slate-200 bg-white p-3 text-left shadow-xs", overlay && "rotate-2 shadow-lg")}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-slate-800">{task.title}</p>
        {assignee && <Avatar user={assignee} size="xs" />}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <PriorityPill priority={task.priority} />
        {task.due_date && (
          <span className={cn("inline-flex items-center gap-1 text-xs", overdue ? "text-rose-600" : "text-slate-500")}>
            <CalendarDays className="size-3.5" />
            {formatDate(task.due_date)}
          </span>
        )}
      </div>
    </div>
  );
}

export function TaskCard({ task, assignee, onOpen }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: "task", columnId: task.column_id },
  });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("list-none", isDragging && "opacity-40")}
    >
      <button
        type="button"
        className="block w-full cursor-grab rounded-xl focus-visible:outline-2 focus-visible:outline-brand-500 active:cursor-grabbing"
        onClick={() => onOpen?.(task)}
        aria-label={`Open task ${task.title}`}
        {...attributes}
        {...listeners}
      >
        <TaskCardBody task={task} assignee={assignee} />
      </button>
    </li>
  );
}
