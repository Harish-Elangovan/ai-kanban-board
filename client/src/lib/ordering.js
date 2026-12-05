// Pure helpers for Kanban ordering, shared by the optimistic UI and the mock API.

export const byPosition = (a, b) => a.position - b.position;

export function tasksInColumn(tasks, columnId) {
  return tasks.filter((t) => t.column_id === columnId).sort(byPosition);
}

/**
 * Move a task to `toIndex` within `toColumnId` and renumber positions of the
 * affected columns as 0..n-1. Returns a new array; input is not mutated.
 */
export function moveTask(tasks, taskId, toColumnId, toIndex) {
  const moving = tasks.find((t) => t.id === taskId);
  if (!moving) return tasks;
  const fromColumnId = moving.column_id;

  const target = tasksInColumn(tasks, toColumnId).filter((t) => t.id !== taskId);
  const index = Math.max(0, Math.min(toIndex, target.length));
  target.splice(index, 0, { ...moving, column_id: toColumnId });

  const updated = new Map(target.map((t, i) => [t.id, { ...t, position: i }]));
  if (fromColumnId !== toColumnId) {
    tasksInColumn(tasks, fromColumnId)
      .filter((t) => t.id !== taskId)
      .forEach((t, i) => updated.set(t.id, { ...t, position: i }));
  }
  return tasks.map((t) => updated.get(t.id) ?? t);
}
