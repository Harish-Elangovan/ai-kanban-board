import { Server } from "socket.io";
import { userFromJwt } from "./middleware/auth.js";
import { membershipOf } from "./services/boards.js";
import { uuid } from "./lib/validation.js";

let io = null;

const boardRoom = (id) => `board:${id}`;
const userRoom = (id) => `user:${id}`;

async function presence(boardId) {
  const sockets = await io.in(boardRoom(boardId)).fetchSockets();
  const users = new Map(sockets.map((s) => [s.data.user.id, { id: s.data.user.id, name: s.data.user.name }]));
  io.to(boardRoom(boardId)).emit("board:presence", { boardId, users: [...users.values()] });
}

export function attachRealtime(httpServer, { origins }) {
  io = new Server(httpServer, { cors: { origin: origins }, serveClient: false });

  io.use(async (socket, next) => {
    try {
      const user = await userFromJwt(socket.handshake.auth?.token);
      if (!user) return next(new Error("Unauthorized"));
      socket.data.user = user;
      next();
    } catch (err) {
      next(err);
    }
  });

  io.on("connection", (socket) => {
    const { user } = socket.data;
    socket.join(userRoom(user.id));

    socket.on("board:join", async (boardId, ack = () => {}) => {
      try {
        if (!uuid.safeParse(boardId).success) throw new Error("Board not found");
        await membershipOf(boardId, user.id);
        await socket.join(boardRoom(boardId));
        ack({ ok: true });
        await presence(boardId);
      } catch {
        ack({ ok: false, error: "Board not found" });
      }
    });

    socket.on("board:leave", async (boardId) => {
      if (!socket.rooms.has(boardRoom(boardId))) return;
      await socket.leave(boardRoom(boardId));
      await presence(boardId);
    });

    socket.on("disconnecting", () => {
      const boards = [...socket.rooms].filter((r) => r.startsWith("board:")).map((r) => r.slice(6));
      // Rooms are only updated after this handler returns.
      setImmediate(() => boards.forEach((id) => presence(id).catch(() => {})));
    });
  });

  return io;
}

export function closeRealtime() {
  io?.close();
  io = null;
}

const MEMBER_PATH = /^\/([^/]+)\/members(?:\/([^/]+))?$/;

// Express middleware for /api/boards: after a successful mutation, tell everyone
// else viewing that board to refetch. Clients send X-Socket-Id to skip themselves.
export function broadcastBoardChanges(req, res, next) {
  if (req.method === "GET") return next();
  res.on("finish", () => {
    if (!io || res.statusCode >= 300) return;
    const [, boardId, section] = req.path.split("/");
    if (!uuid.safeParse(boardId).success || section === "ai") return;

    const by = { id: req.user.id, name: req.user.name };
    const except = req.get("x-socket-id") ?? [];
    io.to(boardRoom(boardId)).except(except).emit("board:changed", { boardId, by, deleted: req.method === "DELETE" && !section });

    const member = MEMBER_PATH.exec(req.path);
    const affected = member && (member[2] ?? req.body?.user_id);
    if (affected) {
      io.to(userRoom(affected)).emit("boards:changed", { boardId });
      if (req.method === "DELETE") {
        io.in(userRoom(affected)).socketsLeave(boardRoom(boardId));
        presence(boardId).catch(() => {});
      }
    }
  });
  next();
}
