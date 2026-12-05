import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { loadBoardAccess } from "../middleware/boardAccess.js";
import { notFound } from "../lib/errors.js";
import { uuid } from "../lib/validation.js";
import * as tasks from "../services/tasks.js";

export const PRIORITIES = ["low", "medium", "high", "urgent"];

const title = z.string().trim().min(1, "Title is required").max(200);
const description = z.string().trim().max(5000);
const priority = z.enum(PRIORITIES);
const dueDate = z.iso.date("Due date must be YYYY-MM-DD").nullable();
const assignee = uuid.nullable();

const createBody = z.object({
  column_id: uuid,
  title,
  description: description.default(""),
  priority: priority.default("medium"),
  due_date: dueDate.or(z.literal("").transform(() => null)).default(null),
  assignee_id: assignee.or(z.literal("").transform(() => null)).default(null),
});

const updateBody = z
  .object({
    title,
    description,
    priority,
    due_date: dueDate.or(z.literal("").transform(() => null)),
    assignee_id: assignee.or(z.literal("").transform(() => null)),
  })
  .partial()
  .strict();

export const suggestion = z.object({ title, description: description.default(""), priority: priority.catch("medium") });
const bulkBody = z.object({ column_id: uuid, tasks: z.array(suggestion).min(1).max(20) });
const moveBody = z.object({ column_id: uuid, position: z.number().int().min(0) });

// Mounted under /api/boards behind requireAuth.
export const boardTasksRouter = Router();
boardTasksRouter.param("boardId", loadBoardAccess);

const taskId = (req) => {
  const result = uuid.safeParse(req.params.taskId);
  if (!result.success) throw notFound("Task not found");
  return result.data;
};

boardTasksRouter.post("/:boardId/tasks", async (req, res) => {
  res.status(201).json({ task: await tasks.createTask(req.user.id, req.params.boardId, createBody.parse(req.body)) });
});

boardTasksRouter.post("/:boardId/tasks/bulk", async (req, res) => {
  const body = bulkBody.parse(req.body);
  res.status(201).json({ tasks: await tasks.createTasks(req.user.id, req.params.boardId, body) });
});

boardTasksRouter.patch("/:boardId/tasks/:taskId", async (req, res) => {
  res.json({ task: await tasks.updateTask(req.user.id, req.params.boardId, taskId(req), updateBody.parse(req.body)) });
});

boardTasksRouter.patch("/:boardId/tasks/:taskId/move", async (req, res) => {
  res.json({ task: await tasks.moveTask(req.user.id, req.params.boardId, taskId(req), moveBody.parse(req.body)) });
});

boardTasksRouter.delete("/:boardId/tasks/:taskId", async (req, res) => {
  await tasks.deleteTask(req.user.id, req.params.boardId, taskId(req));
  res.status(204).end();
});

export const myTasksRouter = Router();
myTasksRouter.get("/mine", requireAuth, async (req, res) => {
  res.json({ tasks: await tasks.tasksForUser(req.user.id) });
});
