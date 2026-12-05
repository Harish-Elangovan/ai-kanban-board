import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { useTestDatabase } from "../testing/db.js";

const ctx = useTestDatabase();

test("demo seed can be re-run and produces usable accounts", async () => {
  const { seedDemo, DEMO_PASSWORD } = await import("../src/db/seed.js");
  await ctx.db.transaction((db) => seedDemo(db));
  await ctx.db.transaction((db) => seedDemo(db));

  const { rows } = await ctx.db.query("SELECT count(*)::int AS n FROM users");
  assert.equal(rows[0].n, 3);

  const login = await request(ctx.app).post("/api/auth/login").send({ email: "demo@taskflow.dev", password: DEMO_PASSWORD }).expect(200);
  const auth = { Authorization: `Bearer ${login.body.token}` };
  const { boards } = (await request(ctx.app).get("/api/boards").set(auth).expect(200)).body;
  assert.deepEqual(boards.map((b) => b.name).sort(), ["Mobile app", "Website relaunch"]);

  const web = boards.find((b) => b.name === "Website relaunch");
  const detail = (await request(ctx.app).get(`/api/boards/${web.id}`).set(auth).expect(200)).body;
  assert.equal(detail.columns.length, 4);
  assert.equal(detail.members.length, 3);
  assert.equal(detail.tasks.length, 8);
  for (const col of detail.columns) {
    const positions = detail.tasks.filter((t) => t.column_id === col.id).map((t) => t.position).sort();
    assert.deepEqual(positions, positions.map((_, i) => i));
  }

  const mine = (await request(ctx.app).get("/api/tasks/mine").set(auth).expect(200)).body.tasks;
  assert.ok(mine.some((t) => t.title === "Push notification settings"));
});
