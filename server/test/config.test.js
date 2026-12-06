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
  assert.equal(cfg.GEMINI_BASE_URL, undefined);
  assert.equal(loadConfig({ ...base, GEMINI_BASE_URL: "https://app.test/api/gemini/" }).GEMINI_BASE_URL, "https://app.test/api/gemini");
  assert.throws(() => loadConfig({ ...base, GEMINI_BASE_URL: "not a url" }), /GEMINI_BASE_URL/);
});

test("loadConfig rejects a localhost DATABASE_URL only in production", () => {
  const local = { ...base, DATABASE_URL: "postgres://postgres:postgres@localhost:5433/taskflow" };
  assert.throws(() => loadConfig({ ...local, NODE_ENV: "production" }), /DATABASE_URL: points at localhost/);
  assert.equal(loadConfig(local).NODE_ENV, "development");
  assert.equal(loadConfig({ ...base, DATABASE_URL: "postgres://u:p@ep-x-pooler.neon.tech/db", NODE_ENV: "production" }).NODE_ENV, "production");
});

test("loadConfig reports every missing variable", () => {
  assert.throws(() => loadConfig({}), /DATABASE_URL[\s\S]*JWT_SECRET/);
});
