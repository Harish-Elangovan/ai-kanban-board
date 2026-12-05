import { ZodError } from "zod";
import { HttpError } from "../lib/errors.js";

export function notFoundRoute(req, res) {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
}

// Express identifies error handlers by their four-argument signature.
export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    return res.status(400).json({ error: details[0]?.message ?? "Invalid request", details });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details && { details: err.details }) });
  }
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Malformed JSON body" });
  if (err.type === "entity.too.large") return res.status(413).json({ error: "Request body too large" });
  // Postgres: invalid uuid / unique violation / FK violation
  if (err.code === "22P02") return res.status(404).json({ error: "Not found" });
  if (err.code === "23505") return res.status(409).json({ error: "That record already exists" });
  if (err.code === "23503") return res.status(400).json({ error: "Referenced record does not exist" });

  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
}
