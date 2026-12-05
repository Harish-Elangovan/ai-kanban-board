import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { errorHandler, notFoundRoute } from "./middleware/errors.js";
import { authRouter } from "./routes/auth.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  app.use("/api/auth", authRouter);

  app.use(notFoundRoute);
  app.use(errorHandler);
  return app;
}
