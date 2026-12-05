// Pure helper: new (id -> {column_id, position}) layout after moving `taskId`
// into `toList` at `position`. Source-column entries get column_id null (unchanged).
export function planMove(fromList, toList, taskId, toColumnId, position) {
  const target = toList.filter((id) => id !== taskId);
  const index = Math.max(0, Math.min(position, target.length));
  target.splice(index, 0, taskId);
  const layout = new Map(target.map((id, i) => [id, { column_id: toColumnId, position: i }]));
  if (fromList !== toList) {
    fromList.filter((id) => id !== taskId).forEach((id, i) => layout.set(id, { column_id: null, position: i }));
  }
  return { layout, index };
}
