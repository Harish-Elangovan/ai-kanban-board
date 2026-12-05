import { HttpError } from "../lib/errors.js";

// Fixed-window, in-memory limiter keyed per user. Good enough for a single
// instance; swap for a shared store if the API is scaled horizontally.
export function rateLimit({ windowMs, max, message = "Too many requests, please slow down." }) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.user?.id ?? req.ip;
    let entry = hits.get(key);
    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      res.set("Retry-After", String(Math.ceil((entry.reset - now) / 1000)));
      throw new HttpError(429, message);
    }
    next();
  };
}
