import bcrypt from "bcryptjs";
import { one, query } from "../db/pool.js";
import { conflict, unauthorized } from "../lib/errors.js";

const PUBLIC = "id, name, email, created_at";

// Compared against when the email is unknown so login timing doesn't reveal which accounts exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

export async function createUser({ name, email, password }) {
  const hash = await bcrypt.hash(password, 10);
  try {
    return await one(`INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING ${PUBLIC}`, [name, email, hash]);
  } catch (err) {
    if (err.code === "23505") throw conflict("An account with this email already exists");
    throw err;
  }
}

export async function authenticate({ email, password }) {
  const row = await one("SELECT id, name, email, created_at, password_hash FROM users WHERE lower(email) = lower($1)", [email]);
  const ok = await bcrypt.compare(password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !ok) throw unauthorized("Invalid email or password");
  const { password_hash: _hash, ...user } = row;
  return user;
}

export const findUserById = (id) => one(`SELECT ${PUBLIC} FROM users WHERE id = $1`, [id]);

export const updateProfile = (id, { name }) => one(`UPDATE users SET name = $2 WHERE id = $1 RETURNING ${PUBLIC}`, [id, name]);

// People matching `term` by name or email, excluding the caller.
export async function searchUsers(userId, term) {
  const { rows } = await query(
    `SELECT ${PUBLIC} FROM users
     WHERE id <> $1 AND (name ILIKE $2 OR email ILIKE $2)
     ORDER BY name LIMIT 8`,
    [userId, `%${term.replace(/[\\%_]/g, "\\$&")}%`]
  );
  return rows;
}

// Everyone who shares at least one board with the caller.
export async function teamOf(userId) {
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.created_at, COUNT(*)::int AS shared_boards
     FROM board_members mine
     JOIN board_members other ON other.board_id = mine.board_id AND other.user_id <> mine.user_id
     JOIN users u ON u.id = other.user_id
     WHERE mine.user_id = $1
     GROUP BY u.id
     ORDER BY u.name`,
    [userId]
  );
  return rows;
}
