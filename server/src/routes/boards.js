import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { loadBoardAccess, requireManager, requireRole } from "../middleware/boardAccess.js";
import { uuid } from "../lib/validation.js";
import { notFound } from "../lib/errors.js";
import { boardActivity } from "../services/activity.js";
import * as boards from "../services/boards.js";
import * as columns from "../services/columns.js";

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex value like #4f46e5");
const boardName = z.string().trim().min(1, "Board name is required").max(80);
const description = z.string().trim().max(500);

const createBody = z.object({ name: boardName, description: description.default(""), color: color.default("#4f46e5") });
const updateBody = z.object({ name: boardName, description, color }).partial().strict();
const memberBody = z.object({ user_id: uuid, role: z.enum(["admin", "member"]).default("member") });
const roleBody = z.object({ role: z.enum(["admin", "member"]) });
const columnBody = z.object({ name: z.string().trim().min(1, "Column name is required").max(40) });
const orderBody = z.object({ ids: z.array(uuid).min(1) });

const parseId = (value, what) => {
  const result = uuid.safeParse(value);
  if (!result.success) throw notFound(`${what} not found`);
  return result.data;
};

export const boardsRouter = Router();
boardsRouter.use(requireAuth);
boardsRouter.param("boardId", loadBoardAccess);

boardsRouter.get("/", async (req, res) => {
  res.json({ boards: await boards.listBoards(req.user.id) });
});

boardsRouter.post("/", async (req, res) => {
  res.status(201).json({ board: await boards.createBoard(req.user.id, createBody.parse(req.body)) });
});

boardsRouter.get("/:boardId", async (req, res) => {
  res.json(await boards.boardDetail(req.user.id, req.params.boardId));
});

boardsRouter.patch("/:boardId", requireManager, async (req, res) => {
  res.json({ board: await boards.updateBoard(req.user.id, req.params.boardId, updateBody.parse(req.body)) });
});

boardsRouter.delete("/:boardId", requireRole("owner"), async (req, res) => {
  await boards.deleteBoard(req.params.boardId);
  res.status(204).end();
});

boardsRouter.get("/:boardId/activity", async (req, res) => {
  res.json({ activity: await boardActivity(req.params.boardId) });
});

// ---- members ----

boardsRouter.post("/:boardId/members", requireManager, async (req, res) => {
  res.status(201).json({ member: await boards.addMember(req.user.id, req.params.boardId, memberBody.parse(req.body)) });
});

boardsRouter.patch("/:boardId/members/:userId", requireManager, async (req, res) => {
  const userId = parseId(req.params.userId, "Member");
  res.json({ member: await boards.updateMember(req.user.id, req.params.boardId, userId, roleBody.parse(req.body)) });
});

boardsRouter.delete("/:boardId/members/:userId", async (req, res) => {
  const userId = parseId(req.params.userId, "Member");
  await boards.removeMember(req.user.id, req.boardRole, req.params.boardId, userId);
  res.status(204).end();
});

// ---- columns ----

boardsRouter.post("/:boardId/columns", requireManager, async (req, res) => {
  res.status(201).json({ column: await columns.createColumn(req.user.id, req.params.boardId, columnBody.parse(req.body)) });
});

boardsRouter.put("/:boardId/columns/order", requireManager, async (req, res) => {
  res.json({ columns: await columns.reorderColumns(req.params.boardId, orderBody.parse(req.body).ids) });
});

boardsRouter.patch("/:boardId/columns/:columnId", requireManager, async (req, res) => {
  const columnId = parseId(req.params.columnId, "Column");
  res.json({ column: await columns.renameColumn(req.user.id, req.params.boardId, columnId, columnBody.parse(req.body)) });
});

boardsRouter.delete("/:boardId/columns/:columnId", requireManager, async (req, res) => {
  await columns.deleteColumn(req.user.id, req.params.boardId, parseId(req.params.columnId, "Column"));
  res.status(204).end();
});
