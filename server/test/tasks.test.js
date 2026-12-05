import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { useTestDatabase } from "../testing/db.js";
import { signUp } from "../testing/api.js";
import { planMove } from "../src/lib/ordering.js";

const ctx = useTestDatabase();
let owner, mate, outsider, board, cols;
const url = (p = "") => `/api/boards/${board.id}/tasks${p}`;

async function layout() {
  const { body } = await owner.as.get(`/api/boards/${board.id}`);
  return Object.fromEntries(
    body.columns.map((c) => [c.name, body.tasks.filter((t) => t.column_id === c.id).sort((a, b) => a.position - b.position).map((t) => `${t.title}@${t.position}`)])
  );
}

test("planMove clamps the index and renumbers both columns", () => {
  const { layout: l, index } = planMove(["a", "b", "c"], ["x", "y"], "b", "TO", 99);
  assert.equal(index, 2);
  assert.deepEqual([...l.entries()], [
    ["x", { column_id: "TO", position: 0 }],
    ["y", { column_id: "TO", position: 1 }],
    ["b", { column_id: "TO", position: 2 }],
    ["a", { column_id: null, position: 0 }],
    ["c", { column_id: null, position: 1 }],
  ]);
});

test("setup", async () => {
  owner = await signUp(ctx.app, { name: "Owner" });
  mate = await signUp(ctx.app, { name: "Mate" });
  outsider = await signUp(ctx.app, { name: "Outsider" });
  board = (await owner.as.post("/api/boards", { name: "Sprint" })).body.board;
  await owner.as.post(`/api/boards/${board.id}/members`, { user_id: mate.user.id }).expect(201);
  cols = (await owner.as.get(`/api/boards/${board.id}`)).body.columns;
});

test("create task appends to the column and validates references", async () => {
  const a = await mate.as.post(url(), { column_id: cols[0].id, title: "A", priority: "high", due_date: "2030-01-15", assignee_id: owner.user.id }).expect(201);
  assert.equal(a.body.task.position, 0);
  assert.equal(a.body.task.due_date, "2030-01-15");
  assert.equal(a.body.task.created_by, mate.user.id);
  for (const t of ["B", "C"]) await owner.as.post(url(), { column_id: cols[0].id, title: t }).expect(201);

  await owner.as.post(url(), { column_id: randomUUID(), title: "X" }).expect(400);
  await owner.as.post(url(), { column_id: cols[0].id, title: "X", assignee_id: outsider.user.id }).expect(400);
  await owner.as.post(url(), { column_id: cols[0].id, title: "X", priority: "meh" }).expect(400);
  await owner.as.post(url(), { column_id: cols[0].id, title: "X", due_date: "15/01/2030" }).expect(400);
  await outsider.as.post(url(), { column_id: cols[0].id, title: "X" }).expect(404);
  assert.deepEqual((await layout())["To do"], ["A@0", "B@1", "C@2"]);
});

test("update task edits allowed fields only", async () => {
  const { body } = await owner.as.get(`/api/boards/${board.id}`);
  const b = body.tasks.find((t) => t.title === "B");
  const res = await mate.as.patch(url(`/${b.id}`), { title: "B2", assignee_id: mate.user.id, due_date: "" }).expect(200);
  assert.equal(res.body.task.title, "B2");
  assert.equal(res.body.task.assignee_id, mate.user.id);
  assert.equal(res.body.task.due_date, null);
  await mate.as.patch(url(`/${b.id}`), { column_id: cols[1].id }).expect(400);
  await mate.as.patch(url(`/${b.id}`), { assignee_id: outsider.user.id }).expect(400);
  await mate.as.patch(url(`/${randomUUID()}`), { title: "nope" }).expect(404);
});

test("move task within and across columns keeps positions contiguous", async () => {
  const { body } = await owner.as.get(`/api/boards/${board.id}`);
  const id = (title) => body.tasks.find((t) => t.title === title).id;

  await owner.as.patch(url(`/${id("C")}/move`), { column_id: cols[0].id, position: 0 }).expect(200);
  assert.deepEqual((await layout())["To do"], ["C@0", "A@1", "B2@2"]);

  const moved = await owner.as.patch(url(`/${id("A")}/move`), { column_id: cols[2].id, position: 50 }).expect(200);
  assert.equal(moved.body.task.column_id, cols[2].id);
  assert.equal(moved.body.task.position, 0);
  const l = await layout();
  assert.deepEqual(l["To do"], ["C@0", "B2@1"]);
  assert.deepEqual(l["Done"], ["A@0"]);

  await owner.as.patch(url(`/${id("A")}/move`), { column_id: randomUUID(), position: 0 }).expect(400);
  const { body: act } = await owner.as.get(`/api/boards/${board.id}/activity`);
  assert.deepEqual(act.activity[0].details, { title: "A", to: "Done" });
});

test("concurrent moves never produce duplicate positions", async () => {
  const { body } = await owner.as.get(`/api/boards/${board.id}`);
  await Promise.all(
    body.tasks.map((t, i) => owner.as.patch(url(`/${t.id}/move`), { column_id: cols[1].id, position: i % 2 }).expect(200))
  );
  const positions = (await layout())["In progress"].map((s) => Number(s.split("@")[1]));
  assert.deepEqual(positions, [0, 1, 2]);
});

test("bulk create appends AI suggestions and logs one activity entry", async () => {
  const res = await mate.as
    .post(url("/bulk"), { column_id: cols[0].id, tasks: [{ title: "S1", priority: "weird" }, { title: "S2", description: "d", priority: "low" }] })
    .expect(201);
  assert.deepEqual(res.body.tasks.map((t) => [t.title, t.priority, t.position]), [["S1", "medium", 0], ["S2", "low", 1]]);
  await mate.as.post(url("/bulk"), { column_id: cols[0].id, tasks: [] }).expect(400);
  const { body } = await owner.as.get(`/api/boards/${board.id}/activity`);
  assert.deepEqual(body.activity[0].details, { count: 2 });
});

test("delete task renumbers its column", async () => {
  const { body } = await owner.as.get(`/api/boards/${board.id}`);
  const s1 = body.tasks.find((t) => t.title === "S1");
  await mate.as.delete(url(`/${s1.id}`)).expect(204);
  await mate.as.delete(url(`/${s1.id}`)).expect(404);
  assert.deepEqual((await layout())["To do"], ["S2@0"]);
});

test("removing a member unassigns their tasks", async () => {
  await owner.as.delete(`/api/boards/${board.id}/members/${mate.user.id}`).expect(204);
  const { body } = await owner.as.get(`/api/boards/${board.id}`);
  assert.ok(body.tasks.every((t) => t.assignee_id !== mate.user.id));
  await owner.as.post(`/api/boards/${board.id}/members`, { user_id: mate.user.id }).expect(201);
});

test("my tasks lists tasks across boards with board context", async () => {
  const { body } = await owner.as.get("/api/tasks/mine").expect(200);
  assert.equal(body.tasks.length, 4);
  const a = body.tasks.find((t) => t.title === "A");
  assert.equal(a.board_name, "Sprint");
  assert.equal(a.column_name, "In progress");
  assert.equal(a.is_done, false);
  assert.equal(a.assignee.name, "Owner");
  assert.deepEqual((await outsider.as.get("/api/tasks/mine")).body.tasks, []);
});

test("dashboard returns stats, boards and the activity feed", async () => {
  const { body } = await owner.as.get(`/api/boards/${board.id}`);
  const a = body.tasks.find((t) => t.title === "A");
  await owner.as.patch(url(`/${a.id}/move`), { column_id: cols[2].id, position: 0 });
  await owner.as.post(url(), { column_id: cols[0].id, title: "Late", due_date: "2000-01-01" });

  const dash = await owner.as.get("/api/dashboard").expect(200);
  assert.deepEqual(dash.body.stats, { boards: 1, tasks: 5, completed: 1, overdue: 1, assigned_to_me: 1 });
  assert.equal(dash.body.boards[0].done_count, 1);
  assert.equal(dash.body.activity.length, 10);
  assert.equal(dash.body.activity[0].board_name, "Sprint");
  assert.equal(dash.body.activity[0].user.name, "Owner");
});

test("user search, team and profile", async () => {
  const search = await owner.as.get("/api/users/search?q=OUT").expect(200);
  assert.deepEqual(search.body.users.map((u) => u.name), ["Outsider"]);
  assert.deepEqual((await owner.as.get("/api/users/search?q=o")).body.users, []);
  assert.deepEqual((await owner.as.get("/api/users/search?q=%25")).body.users, []);
  assert.ok(!(await owner.as.get("/api/users/search?q=owner")).body.users.length, "excludes self");

  const team = await owner.as.get("/api/users/team").expect(200);
  assert.deepEqual(team.body.users.map((u) => [u.name, u.shared_boards]), [["Mate", 1]]);

  const me = await owner.as.patch("/api/users/me", { name: "  Boss " }).expect(200);
  assert.equal(me.body.user.name, "Boss");
  await owner.as.patch("/api/users/me", { name: "B", email: "x@y.z" }).expect(400);
});
