import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { name } from "../lib/validation.js";
import { searchUsers, teamOf, updateProfile } from "../services/users.js";
import { listBoards } from "../services/boards.js";
import { feedFor } from "../services/activity.js";
import { dashboardStats } from "../services/tasks.js";

export const usersRouter = Router();
usersRouter.use(requireAuth);

usersRouter.get("/search", async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  res.json({ users: q.length < 2 ? [] : await searchUsers(req.user.id, q.slice(0, 100)) });
});

usersRouter.get("/team", async (req, res) => {
  res.json({ users: await teamOf(req.user.id) });
});

usersRouter.patch("/me", async (req, res) => {
  const body = z.object({ name }).strict().parse(req.body);
  res.json({ user: await updateProfile(req.user.id, body) });
});

export const dashboardRouter = Router();
dashboardRouter.get("/", requireAuth, async (req, res) => {
  const [stats, boards, activity] = await Promise.all([dashboardStats(req.user.id), listBoards(req.user.id), feedFor(req.user.id)]);
  res.json({ stats, boards, activity });
});
