import { Router } from "express";
import { z } from "zod";
import { query } from "../db/pool.js";
import { loadBoardAccess } from "../middleware/boardAccess.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { uuid } from "../lib/validation.js";
import { boardDetail } from "../services/boards.js";
import { getTask } from "../services/tasks.js";
import * as ai from "../services/ai.js";

const generateBody = z.object({
  goal: z.string().trim().min(3, "Describe the goal in a few words").max(500),
  count: z.number().int().min(1).max(10).default(5),
});
const breakdownBody = z.object({ task_id: uuid });

const today = () => new Date().toISOString().slice(0, 10);

// Mounted under /api/boards behind requireAuth.
export const aiRouter = Router();
aiRouter.param("boardId", loadBoardAccess);
aiRouter.use("/:boardId/ai", rateLimit({ windowMs: 60_000, max: 20, message: "AI request limit reached. Try again in a minute." }));

aiRouter.post("/:boardId/ai/generate", async (req, res) => {
  const body = generateBody.parse(req.body);
  const { board, tasks } = await boardDetail(req.user.id, req.params.boardId);
  const suggestions = await ai.generateTasks({ board, existing: tasks.map((t) => t.title) }, body);
  res.json({ tasks: suggestions });
});

aiRouter.post("/:boardId/ai/breakdown", async (req, res) => {
  const { task_id } = breakdownBody.parse(req.body);
  const task = await getTask(req.params.boardId, task_id);
  const { rows } = await query("SELECT name FROM boards WHERE id = $1", [req.params.boardId]);
  res.json({ subtasks: await ai.breakdownTask({ board: rows[0], task }) });
});

aiRouter.post("/:boardId/ai/summary", async (req, res) => {
  const detail = await boardDetail(req.user.id, req.params.boardId);
  res.json({ summary: await ai.summarizeBoard({ ...detail, today: today() }) });
});
