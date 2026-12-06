import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.DATABASE_URL ??= "postgres://unused";
process.env.JWT_SECRET ??= "test-secret-at-least-16";
const { createApp } = await import("../src/app.js");
const app = createApp();

test("GET /api/health responds ok and reports the deployed commit", async () => {
  let res = await request(app).get("/api/health").expect(200);
  assert.equal(res.body.status, "ok");
  assert.equal(res.body.version, undefined);
  process.env.RENDER_GIT_COMMIT = "953a946c0ffee";
  try {
    res = await request(app).get("/api/health").expect(200);
    assert.equal(res.body.version, "953a946");
  } finally {
    delete process.env.RENDER_GIT_COMMIT;
  }
});

test("unknown routes return JSON 404", async () => {
  const res = await request(app).get("/api/nope").expect(404);
  assert.match(res.body.error, /not found/);
});

test("malformed JSON returns 400", async () => {
  const res = await request(app).post("/api/health").set("Content-Type", "application/json").send("{bad").expect(400);
  assert.equal(res.body.error, "Malformed JSON body");
});
