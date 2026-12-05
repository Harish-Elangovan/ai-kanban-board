import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { signSession } from "../lib/session.js";
import { email, name, password } from "../lib/validation.js";
import { authenticate, createUser } from "../services/users.js";

const registerBody = z.object({ name, email, password });
const loginBody = z.object({ email, password: z.string().min(1, "Password is required") });

export const authRouter = Router();

authRouter.post("/register", async (req, res) => {
  const user = await createUser(registerBody.parse(req.body));
  res.status(201).json({ token: await signSession(user.id), user });
});

authRouter.post("/login", async (req, res) => {
  const user = await authenticate(loginBody.parse(req.body));
  res.json({ token: await signSession(user.id), user });
});

authRouter.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});
