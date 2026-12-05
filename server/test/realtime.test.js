import { after, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { io as connect } from "socket.io-client";
import { useTestDatabase } from "../testing/db.js";
import { signUp } from "../testing/api.js";

const ctx = useTestDatabase();
let server, url, realtime, owner, mate, stranger, board, column;
const sockets = [];

function client(user) {
  const socket = connect(url, { auth: { token: user.jwt }, transports: ["websocket"], forceNew: true, reconnection: false });
  sockets.push(socket);
  return socket;
}

const connected = (socket) =>
  new Promise((resolve, reject) => {
    socket.once("connect", resolve);
    socket.once("connect_error", reject);
  });

function next(socket, event, match = () => true, ms = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out waiting for ${event}`)), ms);
    const handler = (payload) => {
      if (!match(payload)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(payload);
    };
    socket.on(event, handler);
  });
}

function nothing(socket, event, ms = 300) {
  return new Promise((resolve, reject) => {
    const handler = (p) => reject(new Error(`unexpected ${event}: ${JSON.stringify(p)}`));
    socket.on(event, handler);
    setTimeout(() => {
      socket.off(event, handler);
      resolve();
    }, ms);
  });
}

const join = (socket, boardId) => socket.emitWithAck("board:join", boardId);

after(async () => {
  sockets.forEach((s) => s.close());
  realtime?.closeRealtime();
  await new Promise((resolve) => (server ? server.close(resolve) : resolve()));
});

test("setup", async () => {
  realtime = await import("../src/realtime.js");
  server = http.createServer(ctx.app);
  realtime.attachRealtime(server, { origins: "*" });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  url = `http://127.0.0.1:${server.address().port}`;

  owner = await signUp(ctx.app, { name: "Owner" });
  mate = await signUp(ctx.app, { name: "Mate" });
  stranger = await signUp(ctx.app, { name: "Stranger" });
  board = (await owner.as.post("/api/boards", { name: "Live" })).body.board;
  await owner.as.post(`/api/boards/${board.id}/members`, { user_id: mate.user.id });
  column = (await owner.as.get(`/api/boards/${board.id}`)).body.columns[0];
});

test("connections without a valid session are rejected", async () => {
  await assert.rejects(connected(client({ jwt: "nope" })), /Unauthorized/);
});

test("only board members can join a board room, and presence lists who is there", async () => {
  const a = client(owner);
  const b = client(mate);
  const s = client(stranger);
  await Promise.all([connected(a), connected(b), connected(s)]);

  assert.deepEqual(await join(s, board.id), { ok: false, error: "Board not found" });
  assert.deepEqual(await join(a, "not-a-uuid"), { ok: false, error: "Board not found" });

  const seen = next(a, "board:presence", (p) => p.users.length === 2);
  assert.deepEqual(await join(a, board.id), { ok: true });
  assert.deepEqual(await join(b, board.id), { ok: true });
  const presence = await seen;
  assert.equal(presence.boardId, board.id);
  assert.deepEqual(presence.users.map((u) => u.name).sort(), ["Mate", "Owner"]);

  const gone = next(a, "board:presence", (p) => p.users.length === 1);
  b.close();
  assert.deepEqual((await gone).users.map((u) => u.name), ["Owner"]);
  a.close();
  s.close();
});

test("mutations notify other viewers but not the socket that made them", async () => {
  const a = client(owner);
  const b = client(mate);
  const s = client(stranger);
  await Promise.all([connected(a), connected(b), connected(s)]);
  await join(a, board.id);
  await join(b, board.id);

  const toMate = next(b, "board:changed");
  const quietOwner = nothing(a, "board:changed");
  const quietStranger = nothing(s, "board:changed");
  await owner.as
    .post(`/api/boards/${board.id}/tasks`, { column_id: column.id, title: "Realtime!" })
    .set("X-Socket-Id", a.id)
    .expect(201);
  assert.deepEqual(await toMate, { boardId: board.id, by: { id: owner.user.id, name: "Owner" }, deleted: false });
  await Promise.all([quietOwner, quietStranger]);

  // Reads, failures and AI calls don't broadcast.
  const quiet = nothing(b, "board:changed");
  await owner.as.get(`/api/boards/${board.id}`).expect(200);
  await owner.as.post(`/api/boards/${board.id}/tasks`, { column_id: column.id }).expect(400);
  await owner.as.post(`/api/boards/${board.id}/ai/summary`, {}).expect(503);
  await quiet;
  [a, b, s].forEach((x) => x.close());
});

test("removing a member tells them and drops them from the room", async () => {
  const a = client(owner);
  const b = client(mate);
  await Promise.all([connected(a), connected(b)]);
  await join(a, board.id);
  await join(b, board.id);

  const kicked = next(b, "boards:changed");
  const alone = next(a, "board:presence", (p) => p.users.length === 1);
  await owner.as.delete(`/api/boards/${board.id}/members/${mate.user.id}`).expect(204);
  assert.deepEqual(await kicked, { boardId: board.id });
  await alone;

  const quiet = nothing(b, "board:changed");
  await owner.as.patch(`/api/boards/${board.id}`, { name: "Live 2" }).expect(200);
  await quiet;

  const added = next(b, "boards:changed");
  await owner.as.post(`/api/boards/${board.id}/members`, { user_id: mate.user.id }).expect(201);
  assert.deepEqual(await added, { boardId: board.id });

  const deleted = next(a, "board:changed");
  await owner.as.delete(`/api/boards/${board.id}`).expect(204);
  assert.equal((await deleted).deleted, true);
});
