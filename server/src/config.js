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
  GEMINI_MODEL: z.string().default("gemini-2.5-flash"),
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
    corsOrigins: cfg.CLIENT_URL.split(",").map((s) => s.trim()).filter(Boolean),
  };
}

export const config = loadConfig();
