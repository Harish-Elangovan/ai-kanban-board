import { test } from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_URL ??= "postgres://unused";
process.env.JWT_SECRET ??= "test-secret-at-least-16";
const { loadConfig } = await import("../src/config.js");

const base = { DATABASE_URL: "postgres://x", JWT_SECRET: "0123456789abcdef" };

test("loadConfig applies defaults and splits CORS origins", () => {
  const cfg = loadConfig({ ...base, CLIENT_URL: "http://a.test, http://b.test", GEMINI_API_KEY: "" });
  assert.equal(cfg.PORT, 5000);
  assert.deepEqual(cfg.corsOrigins, ["http://a.test", "http://b.test"]);
  assert.equal(cfg.GEMINI_API_KEY, undefined);
});

test("loadConfig reports every missing variable", () => {
  assert.throws(() => loadConfig({}), /DATABASE_URL[\s\S]*JWT_SECRET/);
});
