import pg from "pg";
import { config } from "../config.js";

// Keep DATE columns as 'YYYY-MM-DD' strings instead of timezone-shifted Date objects.
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);

export const pool = new pg.Pool({ connectionString: config.DATABASE_URL, max: 10 });

pool.on("error", (err) => console.error("Postgres pool error", err));

export const query = (text, params) => pool.query(text, params);

export async function one(text, params) {
  const { rows } = await pool.query(text, params);
  return rows[0] ?? null;
}

// Runs `fn(client)` in a transaction, rolling back on any error.
export async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
