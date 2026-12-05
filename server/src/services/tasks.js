import { query, transaction } from "../db/pool.js";
import { badRequest, notFound } from "../lib/errors.js";
import { planMove } from "../lib/ordering.js";
import { logActivity } from "./activity.js";
import { lockBoard } from "./columns.js";

async function assertColumn(db, boardId, columnId) {
  const { rows } = await db.query("SELECT id, name FROM columns WHERE id = $1 AND board_id = $2", [columnId, boardId]);
  if (!rows[0]) throw badRequest("Column does not belong to this board");
  return rows[0];
}

async function assertAssignee(db, boardId, userId) {
  if (!userId) return;
  const { rowCount } = await db.query("SELECT 1 FROM board_members WHERE board_id = $1 AND user_id = $2", [boardId, userId]);
  if (!rowCount) throw badRequest("Assignee must be a member of this board");
}

async function taskIn(db, boardId, taskId) {
  const { rows } = await db.query("SELECT * FROM tasks WHERE id = $1 AND board_id = $2", [taskId, boardId]);
  if (!rows[0]) throw notFound("Task not found");
  return rows[0];
}

async function insertTasks(db, userId, boardId, columnId, items) {
  const { rows: count } = await db.query("SELECT count(*)::int AS n FROM tasks WHERE column_id = $1", [columnId]);
  const { rows } = await db.query(
    `INSERT INTO tasks (board_id, column_id, title, description, priority, due_date, assignee_id, position, created_by)
     SELECT $1, $2, t.title, t.description, t.priority, t.due_date, t.assignee_id, $3 + t.ord, $4
     FROM jsonb_to_recordset($5::jsonb)
       AS t(title text, description text, priority text, due_date date, assignee_id uuid, ord int)
     ORDER BY t.ord
     RETURNING *`,
    [boardId, columnId, count[0].n, userId, JSON.stringify(items.map((item, ord) => ({ ...item, ord })))]
  );
  return rows;
}

export function createTask(userId, boardId, { column_id, ...fields }) {
  return transaction(async (db) => {
    await lockBoard(db, boardId);
    await assertColumn(db, boardId, column_id);
    await assertAssignee(db, boardId, fields.assignee_id);
    const [task] = await insertTasks(db, userId, boardId, column_id, [fields]);
    await logActivity(db, boardId, userId, "task.created", { title: task.title });
    return task;
  });
}

export function createTasks(userId, boardId, { column_id, tasks }) {
  return transaction(async (db) => {
    await lockBoard(db, boardId);
    await assertColumn(db, boardId, column_id);
    const created = await insertTasks(db, userId, boardId, column_id, tasks);
    await logActivity(db, boardId, userId, "ai.tasks_added", { count: created.length });
    return created;
  });
}

export function updateTask(userId, boardId, taskId, changes) {
  return transaction(async (db) => {
    const task = await taskIn(db, boardId, taskId);
    const fields = Object.keys(changes);
    if (!fields.length) return task;
    if ("assignee_id" in changes) await assertAssignee(db, boardId, changes.assignee_id);
    const sets = fields.map((f, i) => `${f} = $${i + 2}`).join(", ");
    const { rows } = await db.query(`UPDATE tasks SET ${sets}, updated_at = now() WHERE id = $1 RETURNING *`, [
      taskId,
      ...fields.map((f) => changes[f]),
    ]);
    await logActivity(db, boardId, userId, "task.updated", { title: rows[0].title });
    return rows[0];
  });
}

export function moveTask(userId, boardId, taskId, { column_id, position }) {
  return transaction(async (db) => {
    await lockBoard(db, boardId);
    const task = await taskIn(db, boardId, taskId);
    const toColumn = await assertColumn(db, boardId, column_id);
    const idsIn = async (col) =>
      (await db.query("SELECT id FROM tasks WHERE column_id = $1 ORDER BY position, created_at", [col])).rows.map((r) => r.id);
    const toList = await idsIn(column_id);
    const fromList = task.column_id === column_id ? toList : await idsIn(task.column_id);
    const { layout } = planMove(fromList, toList, taskId, column_id, position);

    const ids = [...layout.keys()];
    await db.query(
      `UPDATE tasks t
       SET position = v.position,
           column_id = COALESCE(v.column_id, t.column_id),
           updated_at = CASE WHEN t.id = $4 THEN now() ELSE t.updated_at END
       FROM unnest($1::uuid[], $2::int[], $3::uuid[]) AS v(id, position, column_id)
       WHERE t.id = v.id`,
      [ids, ids.map((id) => layout.get(id).position), ids.map((id) => layout.get(id).column_id), taskId]
    );
    const moved = task.column_id !== column_id;
    await logActivity(db, boardId, userId, "task.moved", { title: task.title, to: moved ? toColumn.name : null });
    return taskIn(db, boardId, taskId);
  });
}

export function deleteTask(userId, boardId, taskId) {
  return transaction(async (db) => {
    await lockBoard(db, boardId);
    const task = await taskIn(db, boardId, taskId);
    await db.query("DELETE FROM tasks WHERE id = $1", [taskId]);
    await db.query(
      `UPDATE tasks t SET position = r.pos
       FROM (SELECT id, (row_number() OVER (ORDER BY position, created_at) - 1)::int AS pos FROM tasks WHERE column_id = $1) r
       WHERE t.id = r.id AND t.position <> r.pos`,
      [task.column_id]
    );
    await logActivity(db, boardId, userId, "task.deleted", { title: task.title });
  });
}

export async function getTask(boardId, taskId) {
  const { rows } = await query("SELECT * FROM tasks WHERE id = $1 AND board_id = $2", [taskId, boardId]);
  if (!rows[0]) throw notFound("Task not found");
  return rows[0];
}

// Every task on the user's boards, decorated for list/calendar views.
export async function tasksForUser(userId) {
  const { rows } = await query(
    `SELECT t.*, b.name AS board_name, b.color AS board_color, c.name AS column_name,
       c.id = (SELECT d.id FROM columns d WHERE d.board_id = t.board_id ORDER BY d.position DESC LIMIT 1) AS is_done,
       CASE WHEN u.id IS NULL THEN NULL ELSE json_build_object('id', u.id, 'name', u.name, 'email', u.email) END AS assignee
     FROM tasks t
     JOIN board_members me ON me.board_id = t.board_id AND me.user_id = $1
     JOIN boards b ON b.id = t.board_id
     JOIN columns c ON c.id = t.column_id
     LEFT JOIN users u ON u.id = t.assignee_id
     ORDER BY t.due_date NULLS LAST, t.created_at`,
    [userId]
  );
  return rows;
}

export async function dashboardStats(userId) {
  const { rows } = await query(
    `WITH my_boards AS (SELECT board_id FROM board_members WHERE user_id = $1),
          done_cols AS (
            SELECT DISTINCT ON (board_id) board_id, id FROM columns
            WHERE board_id IN (SELECT board_id FROM my_boards) ORDER BY board_id, position DESC)
     SELECT
       (SELECT count(*)::int FROM my_boards) AS boards,
       count(t.id)::int AS tasks,
       count(t.id) FILTER (WHERE d.id IS NOT NULL)::int AS completed,
       count(t.id) FILTER (WHERE d.id IS NULL AND t.due_date < CURRENT_DATE)::int AS overdue,
       count(t.id) FILTER (WHERE t.assignee_id = $1)::int AS assigned_to_me
     FROM tasks t
     LEFT JOIN done_cols d ON d.id = t.column_id
     WHERE t.board_id IN (SELECT board_id FROM my_boards)`,
    [userId]
  );
  return rows[0];
}
