import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { useTestDatabase } from "../testing/db.js";
import { signUp } from "../testing/api.js";

const ctx = useTestDatabase();

test("register returns a JWT and the public user", async () => {
  const res = await request(ctx.app)
    .post("/api/auth/register")
    .send({ name: "  Ada Lovelace ", email: "Ada@Example.com", password: "password123" })
    .expect(201);
  assert.ok(res.body.token);
  assert.equal(res.body.user.name, "Ada Lovelace");
  assert.equal(res.body.user.email, "ada@example.com");
  assert.equal(res.body.user.password_hash, undefined);
});

test("register rejects duplicate emails case-insensitively", async () => {
  const res = await request(ctx.app)
    .post("/api/auth/register")
    .send({ name: "Ada", email: "ADA@example.com", password: "password123" })
    .expect(409);
  assert.match(res.body.error, /already exists/);
});

test("register validates input", async () => {
  const res = await request(ctx.app).post("/api/auth/register").send({ name: "A", email: "nope", password: "short" }).expect(400);
  assert.deepEqual(res.body.details.map((d) => d.path).sort(), ["email", "name", "password"]);
});

test("login succeeds with the right password and fails otherwise", async () => {
  const ok = await request(ctx.app).post("/api/auth/login").send({ email: "ada@EXAMPLE.com", password: "password123" }).expect(200);
  assert.equal(ok.body.user.email, "ada@example.com");

  const bad = await request(ctx.app).post("/api/auth/login").send({ email: "ada@example.com", password: "wrong-pass" }).expect(401);
  const unknown = await request(ctx.app).post("/api/auth/login").send({ email: "who@example.com", password: "wrong-pass" }).expect(401);
  assert.equal(bad.body.error, unknown.body.error);
});

test("me requires a valid bearer JWT", async () => {
  const { user, as } = await signUp(ctx.app, { name: "Grace" });
  const res = await as.get("/api/auth/me").expect(200);
  assert.deepEqual(res.body.user, user);

  await request(ctx.app).get("/api/auth/me").expect(401);
  await request(ctx.app).get("/api/auth/me").set("Authorization", "Bearer garbage").expect(401);
});
