import { test } from "node:test";
import assert from "node:assert/strict";
import { useTestDatabase } from "../testing/db.js";

const ctx = useTestDatabase();

test("migrations are idempotent", async () => {
  const { migrate } = await import("../src/db/migrate.js");
  await migrate();
  const { rows } = await ctx.db.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1");
  assert.deepEqual(
    rows.map((r) => r.table_name),
    ["activity", "board_members", "boards", "columns", "tasks", "users"]
  );
});

test("emails are unique regardless of case", async () => {
  await ctx.db.query("INSERT INTO users (name, email, password_hash) VALUES ('A', 'a@x.dev', 'h')");
  await assert.rejects(ctx.db.query("INSERT INTO users (name, email, password_hash) VALUES ('B', 'A@X.dev', 'h')"), { code: "23505" });
});

test("check constraints reject invalid roles and priorities", async () => {
  const user = await ctx.db.one("SELECT id FROM users LIMIT 1");
  const board = await ctx.db.one("INSERT INTO boards (name, owner_id) VALUES ('B', $1) RETURNING id", [user.id]);
  await assert.rejects(ctx.db.query("INSERT INTO board_members VALUES ($1, $2, 'king')", [board.id, user.id]), { code: "23514" });
  const col = await ctx.db.one("INSERT INTO columns (board_id, name, position) VALUES ($1, 'Todo', 0) RETURNING id", [board.id]);
  await assert.rejects(
    ctx.db.query("INSERT INTO tasks (board_id, column_id, title, priority, position) VALUES ($1, $2, 't', 'meh', 0)", [board.id, col.id]),
    { code: "23514" }
  );
});

test("dates round-trip as plain strings", async () => {
  const row = await ctx.db.one("SELECT '2025-03-09'::date AS d");
  assert.equal(row.d, "2025-03-09");
});

test("transaction rolls back on error", async () => {
  await assert.rejects(
    ctx.db.transaction(async (c) => {
      await c.query("INSERT INTO users (name, email, password_hash) VALUES ('T', 'tx@x.dev', 'h')");
      throw new Error("boom");
    }),
    /boom/
  );
  assert.equal(await ctx.db.one("SELECT 1 FROM users WHERE email = 'tx@x.dev'"), null);
});
