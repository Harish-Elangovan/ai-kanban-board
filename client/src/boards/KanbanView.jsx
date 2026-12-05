import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { ColumnLane } from "./ColumnLane";
import { TaskCardBody } from "./TaskCard";
import { moveTask, tasksInColumn } from "../lib/ordering";

// Resolve where a drop target points: a column (empty area) or a task in it.
function resolveTarget(tasks, overId) {
  const overTask = tasks.find((t) => t.id === overId);
  if (!overTask) return { columnId: overId, index: Infinity };
  const index = tasksInColumn(tasks, overTask.column_id).findIndex((t) => t.id === overId);
  return { columnId: overTask.column_id, index };
}

export function KanbanView({ columns, tasks, membersById, canManage, actions, onOpenTask }) {
  const [draft, setDraft] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const shown = draft ?? tasks;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const activeTask = useMemo(() => shown.find((t) => t.id === activeId), [shown, activeId]);

  function onDragStart({ active }) {
    setActiveId(active.id);
    setDraft(tasks);
  }

  function onDragOver({ active, over }) {
    if (!over || !draft) return;
    const current = draft.find((t) => t.id === active.id);
    const target = resolveTarget(draft, over.id);
    if (current && target.columnId !== current.column_id) {
      setDraft(moveTask(draft, active.id, target.columnId, target.index));
    }
  }

  function onDragEnd({ active, over }) {
    const working = draft;
    setActiveId(null);
    setDraft(null);
    if (!over || !working) return;

    const target = resolveTarget(working, over.id);
    const final = moveTask(working, active.id, target.columnId, target.index);
    const position = tasksInColumn(final, target.columnId).findIndex((t) => t.id === active.id);
    const original = tasks.find((t) => t.id === active.id);
    if (original.column_id !== target.columnId || original.position !== position) {
      actions.moveTask(active.id, target.columnId, position);
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setActiveId(null);
        setDraft(null);
      }}
    >
      {columns.map((col) => (
        <ColumnLane
          key={col.id}
          column={col}
          tasks={tasksInColumn(shown, col.id)}
          membersById={membersById}
          canManage={canManage}
          onOpenTask={onOpenTask}
          onAddTask={(title) => actions.createTask({ title, column_id: col.id })}
          onRename={(name) => actions.renameColumn(col.id, name)}
          onDelete={() => actions.deleteColumn(col.id)}
        />
      ))}
      <DragOverlay>{activeTask && <TaskCardBody task={activeTask} assignee={membersById.get(activeTask.assignee_id)} overlay />}</DragOverlay>
    </DndContext>
  );
}
