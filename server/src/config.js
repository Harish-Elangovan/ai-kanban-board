import dotenv from "dotenv";
import { z } from "zod";

// Tests configure their own environment; never let them pick up the developer's .env.
if (!process.env.NODE_TEST_CONTEXT) dotenv.config({ quiet: true });

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required (e.g. your Neon connection string)"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  CLIENT_URL: z.string().default("http://localhost:5173"),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-3.1-flash-lite"),
  // Used when the primary model is overloaded, out of quota or too slow; set to "" to disable.
  GEMINI_FALLBACK_MODEL: z.string().default("gemini-3.5-flash"),
  // Per-model time limit before giving up (or moving to the fallback model).
  GEMINI_TIMEOUT_MS: z.coerce.number().int().positive().default(20000),
  // Optional relay for Gemini calls (e.g. https://<app>.vercel.app/api/gemini) when the host's region is blocked.
  GEMINI_BASE_URL: z.string().url().optional().or(z.literal("")),
}).superRefine((cfg, ctx) => {
  if (cfg.NODE_ENV !== "production") return;
  let host;
  try {
    host = new URL(cfg.DATABASE_URL).hostname;
  } catch {
    return;
  }
  if (["localhost", "127.0.0.1", "[::1]"].includes(host)) {
    ctx.addIssue({
      code: "custom",
      path: ["DATABASE_URL"],
      message: "points at localhost in production; set it to your hosted database (e.g. the Neon pooled connection string)",
    });
  }
});

export function loadConfig(env = process.env) {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  const cfg = parsed.data;
  return {
    ...cfg,
    GEMINI_API_KEY: cfg.GEMINI_API_KEY || undefined,
    GEMINI_BASE_URL: cfg.GEMINI_BASE_URL?.replace(/\/+$/, "") || undefined,
    corsOrigins: cfg.CLIENT_URL.split(",").map((s) => s.trim()).filter(Boolean),
  };
}

export const config = loadConfig();
