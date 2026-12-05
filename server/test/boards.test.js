import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { useTestDatabase } from "../testing/db.js";
import { signUp } from "../testing/api.js";

const ctx = useTestDatabase();
let owner, priya, sam, board;

test("create board seeds default columns, owner membership and activity", async () => {
  owner = await signUp(ctx.app, { name: "Owner" });
  priya = await signUp(ctx.app, { name: "Priya" });
  sam = await signUp(ctx.app, { name: "Sam" });

  const res = await owner.as.post("/api/boards", { name: " Launch ", color: "#059669" }).expect(201);
  board = res.body.board;
  assert.equal(board.name, "Launch");
  assert.equal(board.role, "owner");
  assert.equal(board.member_count, 1);
  assert.deepEqual(board.members.map((m) => [m.name, m.role]), [["Owner", "owner"]]);

  const detail = await owner.as.get(`/api/boards/${board.id}`).expect(200);
  assert.deepEqual(detail.body.columns.map((c) => [c.name, c.position]), [["To do", 0], ["In progress", 1], ["Done", 2]]);
  assert.deepEqual(detail.body.tasks, []);

  const activity = await owner.as.get(`/api/boards/${board.id}/activity`).expect(200);
  assert.equal(activity.body.activity[0].action, "board.created");
  assert.equal(activity.body.activity[0].user.name, "Owner");
});

test("board create validates input", async () => {
  await owner.as.post("/api/boards", { name: "" }).expect(400);
  await owner.as.post("/api/boards", { name: "X", color: "red" }).expect(400);
});

test("non-members cannot see the board and get 404", async () => {
  await priya.as.get(`/api/boards/${board.id}`).expect(404);
  await priya.as.get(`/api/boards/not-a-uuid`).expect(404);
  await priya.as.get(`/api/boards/${randomUUID()}`).expect(404);
  const list = await priya.as.get("/api/boards").expect(200);
  assert.deepEqual(list.body.boards, []);
});

test("owner manages members and roles", async () => {
  const added = await owner.as.post(`/api/boards/${board.id}/members`, { user_id: priya.user.id }).expect(201);
  assert.deepEqual(added.body.member, { id: priya.user.id, name: "Priya", email: priya.user.email, role: "member" });
  await owner.as.post(`/api/boards/${board.id}/members`, { user_id: priya.user.id }).expect(409);
  await owner.as.post(`/api/boards/${board.id}/members`, { user_id: randomUUID() }).expect(404);
  await owner.as.post(`/api/boards/${board.id}/members`, { user_id: sam.user.id, role: "owner" }).expect(400);

  // Members can read but not manage.
  await priya.as.get(`/api/boards/${board.id}`).expect(200);
  await priya.as.post(`/api/boards/${board.id}/members`, { user_id: sam.user.id }).expect(403);
  await priya.as.patch(`/api/boards/${board.id}`, { name: "Nope" }).expect(403);

  const promoted = await owner.as.patch(`/api/boards/${board.id}/members/${priya.user.id}`, { role: "admin" }).expect(200);
  assert.equal(promoted.body.member.role, "admin");

  // Admins can invite and rename, but not delete the board or change the owner.
  await priya.as.post(`/api/boards/${board.id}/members`, { user_id: sam.user.id }).expect(201);
  await priya.as.patch(`/api/boards/${board.id}`, { name: "Launch v2" }).expect(200);
  await priya.as.patch(`/api/boards/${board.id}/members/${owner.user.id}`, { role: "member" }).expect(403);
  await priya.as.delete(`/api/boards/${board.id}/members/${owner.user.id}`).expect(403);
  await priya.as.delete(`/api/boards/${board.id}`).expect(403);
});

test("members can leave; others need manager rights to remove them", async () => {
  await sam.as.delete(`/api/boards/${board.id}/members/${priya.user.id}`).expect(403);
  await sam.as.delete(`/api/boards/${board.id}/members/${sam.user.id}`).expect(204);
  await sam.as.get(`/api/boards/${board.id}`).expect(404);

  const { body } = await owner.as.get(`/api/boards/${board.id}/activity`).expect(200);
  assert.deepEqual(
    body.activity.slice(0, 5).map((a) => a.action),
    ["member.removed", "board.updated", "member.added", "member.updated", "member.added"]
  );
});

test("board list includes counts and the caller's role", async () => {
  const { body } = await priya.as.get("/api/boards").expect(200);
  assert.equal(body.boards.length, 1);
  assert.equal(body.boards[0].name, "Launch v2");
  assert.equal(body.boards[0].role, "admin");
  assert.equal(body.boards[0].member_count, 2);
  assert.equal(body.boards[0].task_count, 0);
});

test("columns can be created, renamed, reordered and deleted", async () => {
  const url = `/api/boards/${board.id}/columns`;
  const review = (await owner.as.post(url, { name: "Review" }).expect(201)).body.column;
  assert.equal(review.position, 3);
  await owner.as.patch(`${url}/${review.id}`, { name: "QA" }).expect(200);
  await sam.as.post(url, { name: "Hack" }).expect(404);

  const cols = (await owner.as.get(`/api/boards/${board.id}`)).body.columns;
  const reversed = cols.map((c) => c.id).reverse();
  const reordered = await owner.as.put(`${url}/order`, { ids: reversed }).expect(200);
  assert.deepEqual(reordered.body.columns.map((c) => c.name), ["QA", "Done", "In progress", "To do"]);
  await owner.as.put(`${url}/order`, { ids: reversed.slice(1) }).expect(400);

  await owner.as.delete(`${url}/${reversed[1]}`).expect(204);
  const after = (await owner.as.get(`/api/boards/${board.id}`)).body.columns;
  assert.deepEqual(after.map((c) => [c.name, c.position]), [["QA", 0], ["In progress", 1], ["To do", 2]]);
  await owner.as.delete(`${url}/${randomUUID()}`).expect(404);
});

test("only the owner can delete a board", async () => {
  await owner.as.delete(`/api/boards/${board.id}`).expect(204);
  await owner.as.get(`/api/boards/${board.id}`).expect(404);
  const { rows } = await ctx.db.query("SELECT count(*)::int AS n FROM columns WHERE board_id = $1", [board.id]);
  assert.equal(rows[0].n, 0);
});
