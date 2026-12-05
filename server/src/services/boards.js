import { one, query, transaction } from "../db/pool.js";
import { conflict, forbidden, notFound } from "../lib/errors.js";
import { logActivity } from "./activity.js";

export const DEFAULT_COLUMNS = ["To do", "In progress", "Done"];

// Board row + caller's role + counts + member list, scoped to boards the user belongs to.
const SUMMARY = `
  SELECT b.*, me.role,
    (SELECT count(*)::int FROM tasks t WHERE t.board_id = b.id) AS task_count,
    (SELECT count(*)::int FROM tasks t WHERE t.column_id = (
       SELECT c.id FROM columns c WHERE c.board_id = b.id ORDER BY c.position DESC LIMIT 1)) AS done_count,
    (SELECT count(*)::int FROM board_members m WHERE m.board_id = b.id) AS member_count,
    (SELECT json_agg(json_build_object('id', u.id, 'name', u.name, 'email', u.email, 'role', m.role) ORDER BY m.created_at)
       FROM board_members m JOIN users u ON u.id = m.user_id WHERE m.board_id = b.id) AS members
  FROM boards b
  JOIN board_members me ON me.board_id = b.id AND me.user_id = $1`;

export async function listBoards(userId) {
  const { rows } = await query(`${SUMMARY} ORDER BY me.created_at, b.created_at`, [userId]);
  return rows;
}

export const boardSummary = (userId, boardId) => one(`${SUMMARY} WHERE b.id = $2`, [userId, boardId]);

export async function membershipOf(boardId, userId) {
  const row = await one("SELECT role FROM board_members WHERE board_id = $1 AND user_id = $2", [boardId, userId]);
  if (!row) throw notFound("Board not found");
  return row;
}

export async function createBoard(userId, { name, description, color }) {
  const id = await transaction(async (db) => {
    const { rows } = await db.query("INSERT INTO boards (name, description, color, owner_id) VALUES ($1, $2, $3, $4) RETURNING id", [
      name,
      description,
      color,
      userId,
    ]);
    const boardId = rows[0].id;
    await db.query("INSERT INTO board_members (board_id, user_id, role) VALUES ($1, $2, 'owner')", [boardId, userId]);
    await db.query("INSERT INTO columns (board_id, name, position) SELECT $1, name, ord - 1 FROM unnest($2::text[]) WITH ORDINALITY AS c(name, ord)", [
      boardId,
      DEFAULT_COLUMNS,
    ]);
    await logActivity(db, boardId, userId, "board.created");
    return boardId;
  });
  return boardSummary(userId, id);
}

export async function boardDetail(userId, boardId) {
  const board = await boardSummary(userId, boardId);
  if (!board) throw notFound("Board not found");
  const [columns, tasks] = await Promise.all([
    query("SELECT * FROM columns WHERE board_id = $1 ORDER BY position", [boardId]),
    query("SELECT * FROM tasks WHERE board_id = $1 ORDER BY position, created_at", [boardId]),
  ]);
  return { board, members: board.members, columns: columns.rows, tasks: tasks.rows };
}

export async function updateBoard(userId, boardId, changes) {
  const fields = Object.keys(changes);
  if (fields.length) {
    await transaction(async (db) => {
      const sets = fields.map((f, i) => `${f} = $${i + 2}`).join(", ");
      await db.query(`UPDATE boards SET ${sets}, updated_at = now() WHERE id = $1`, [boardId, ...fields.map((f) => changes[f])]);
      await logActivity(db, boardId, userId, "board.updated");
    });
  }
  return boardSummary(userId, boardId);
}

export async function deleteBoard(boardId) {
  await query("DELETE FROM boards WHERE id = $1", [boardId]);
}

// ---- members ----

const memberRow = (boardId, userId) =>
  one("SELECT u.id, u.name, u.email, m.role FROM board_members m JOIN users u ON u.id = m.user_id WHERE m.board_id = $1 AND m.user_id = $2", [
    boardId,
    userId,
  ]);

export async function addMember(actorId, boardId, { user_id, role }) {
  const user = await one("SELECT id, name FROM users WHERE id = $1", [user_id]);
  if (!user) throw notFound("User not found");
  await transaction(async (db) => {
    const { rowCount } = await db.query("INSERT INTO board_members (board_id, user_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [
      boardId,
      user_id,
      role,
    ]);
    if (!rowCount) throw conflict("Already a member");
    await logActivity(db, boardId, actorId, "member.added", { name: user.name, role });
  });
  return memberRow(boardId, user_id);
}

async function targetMember(boardId, userId) {
  const member = await memberRow(boardId, userId);
  if (!member) throw notFound("Member not found");
  return member;
}

export async function updateMember(actorId, boardId, userId, { role }) {
  const member = await targetMember(boardId, userId);
  if (member.role === "owner") throw forbidden("The owner's role can't be changed");
  await transaction(async (db) => {
    await db.query("UPDATE board_members SET role = $3 WHERE board_id = $1 AND user_id = $2", [boardId, userId, role]);
    await logActivity(db, boardId, actorId, "member.updated", { name: member.name, role });
  });
  return { ...member, role };
}

export async function removeMember(actorId, actorRole, boardId, userId) {
  const self = actorId === userId;
  if (!self && actorRole !== "owner" && actorRole !== "admin") throw forbidden();
  const member = await targetMember(boardId, userId);
  if (member.role === "owner") throw forbidden("The owner can't be removed");
  await transaction(async (db) => {
    await db.query("DELETE FROM board_members WHERE board_id = $1 AND user_id = $2", [boardId, userId]);
    await db.query("UPDATE tasks SET assignee_id = NULL, updated_at = now() WHERE board_id = $1 AND assignee_id = $2", [boardId, userId]);
    await logActivity(db, boardId, actorId, "member.removed", { name: member.name });
  });
}
