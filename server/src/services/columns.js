import { transaction } from "../db/pool.js";
import { badRequest, notFound } from "../lib/errors.js";
import { logActivity } from "./activity.js";

// Serialises structural edits on one board so positions never collide.
export const lockBoard = (db, boardId) => db.query("SELECT 1 FROM boards WHERE id = $1 FOR UPDATE", [boardId]);

async function columnIn(db, boardId, columnId) {
  const { rows } = await db.query("SELECT * FROM columns WHERE id = $1 AND board_id = $2", [columnId, boardId]);
  if (!rows[0]) throw notFound("Column not found");
  return rows[0];
}

export function renumberColumns(db, boardId) {
  return db.query(
    `UPDATE columns c SET position = r.pos
     FROM (SELECT id, (row_number() OVER (ORDER BY position, created_at) - 1)::int AS pos FROM columns WHERE board_id = $1) r
     WHERE c.id = r.id AND c.position <> r.pos`,
    [boardId]
  );
}

export function createColumn(userId, boardId, { name }) {
  return transaction(async (db) => {
    await lockBoard(db, boardId);
    const { rows } = await db.query(
      `INSERT INTO columns (board_id, name, position)
       VALUES ($1, $2, (SELECT count(*) FROM columns WHERE board_id = $1)) RETURNING *`,
      [boardId, name]
    );
    await logActivity(db, boardId, userId, "column.created", { name });
    return rows[0];
  });
}

export function renameColumn(userId, boardId, columnId, { name }) {
  return transaction(async (db) => {
    await columnIn(db, boardId, columnId);
    const { rows } = await db.query("UPDATE columns SET name = $2 WHERE id = $1 RETURNING *", [columnId, name]);
    await logActivity(db, boardId, userId, "column.updated", { name });
    return rows[0];
  });
}

export function reorderColumns(boardId, ids) {
  return transaction(async (db) => {
    await lockBoard(db, boardId);
    const { rows } = await db.query("SELECT id FROM columns WHERE board_id = $1", [boardId]);
    const current = new Set(rows.map((r) => r.id));
    if (ids.length !== current.size || new Set(ids).size !== ids.length || !ids.every((id) => current.has(id))) {
      throw badRequest("Column order must list every column on the board exactly once");
    }
    await db.query("UPDATE columns c SET position = v.pos - 1 FROM unnest($1::uuid[]) WITH ORDINALITY AS v(id, pos) WHERE c.id = v.id", [ids]);
    const result = await db.query("SELECT * FROM columns WHERE board_id = $1 ORDER BY position", [boardId]);
    return result.rows;
  });
}

export function deleteColumn(userId, boardId, columnId) {
  return transaction(async (db) => {
    await lockBoard(db, boardId);
    const column = await columnIn(db, boardId, columnId);
    await db.query("DELETE FROM columns WHERE id = $1", [columnId]);
    await renumberColumns(db, boardId);
    await logActivity(db, boardId, userId, "column.deleted", { name: column.name });
  });
}
