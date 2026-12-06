import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { errorHandler, notFoundRoute } from "./middleware/errors.js";
import { requireAuth } from "./middleware/auth.js";
import { authRouter } from "./routes/auth.js";
import { boardsRouter } from "./routes/boards.js";
import { boardTasksRouter, myTasksRouter } from "./routes/tasks.js";
import { dashboardRouter, usersRouter } from "./routes/users.js";
import { aiRouter } from "./routes/ai.js";
import { broadcastBoardChanges } from "./realtime.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: config.corsOrigins, exposedHeaders: ["Retry-After"] }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (req, res) => {
    // RENDER_GIT_COMMIT is set by Render; it shows which build is serving traffic.
    const version = process.env.RENDER_GIT_COMMIT?.slice(0, 7);
    res.json({ status: "ok", time: new Date().toISOString(), ...(version && { version }) });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/boards", requireAuth, broadcastBoardChanges, boardsRouter, boardTasksRouter, aiRouter);
  app.use("/api/tasks", myTasksRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/dashboard", dashboardRouter);

  app.use(notFoundRoute);
  app.use(errorHandler);
  return app;
}
