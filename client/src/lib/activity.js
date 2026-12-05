const labels = {
  "board.created": () => "created the board",
  "board.updated": () => "updated board settings",
  "column.created": (d) => `added column "${d.name}"`,
  "column.updated": (d) => `renamed a column to "${d.name}"`,
  "column.deleted": (d) => `deleted column "${d.name}"`,
  "task.created": (d) => `created "${d.title}"`,
  "task.updated": (d) => `updated "${d.title}"`,
  "task.moved": (d) => (d.to ? `moved "${d.title}" to ${d.to}` : `reordered "${d.title}"`),
  "task.deleted": (d) => `deleted "${d.title}"`,
  "member.added": (d) => `added ${d.name} as ${d.role}`,
  "member.updated": (d) => `made ${d.name} ${d.role}`,
  "member.removed": (d) => `removed ${d.name}`,
  "ai.tasks_added": (d) => `added ${d.count} AI-suggested task${d.count === 1 ? "" : "s"}`,
};

export function describeActivity({ action, details = {} }) {
  return labels[action]?.(details) ?? action;
}
