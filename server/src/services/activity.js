import { query } from "../db/pool.js";

export function logActivity(db, boardId, userId, action, details = {}) {
  return db.query("INSERT INTO activity (board_id, user_id, action, details) VALUES ($1, $2, $3, $4)", [boardId, userId, action, details]);
}

const USER_JSON = "CASE WHEN u.id IS NULL THEN NULL ELSE json_build_object('id', u.id, 'name', u.name, 'email', u.email) END";

export async function boardActivity(boardId, limit = 30) {
  const { rows } = await query(
    `SELECT a.id, a.board_id, a.user_id, a.action, a.details, a.created_at, ${USER_JSON} AS user
     FROM activity a LEFT JOIN users u ON u.id = a.user_id
     WHERE a.board_id = $1
     ORDER BY a.created_at DESC, a.id
     LIMIT $2`,
    [boardId, limit]
  );
  return rows;
}

// Recent activity across every board the user belongs to.
export async function feedFor(userId, limit = 10) {
  const { rows } = await query(
    `SELECT a.id, a.board_id, a.user_id, a.action, a.details, a.created_at, ${USER_JSON} AS user, b.name AS board_name
     FROM activity a
     JOIN board_members me ON me.board_id = a.board_id AND me.user_id = $1
     JOIN boards b ON b.id = a.board_id
     LEFT JOIN users u ON u.id = a.user_id
     ORDER BY a.created_at DESC, a.id
     LIMIT $2`,
    [userId, limit]
  );
  return rows;
}
