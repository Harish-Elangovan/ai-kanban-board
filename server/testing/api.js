import request from "supertest";
import { randomUUID } from "node:crypto";

// Registers a fresh user and returns a supertest agent-like helper bound to their JWT.
export async function signUp(app, overrides = {}) {
  const body = {
    name: overrides.name ?? "Test User",
    email: overrides.email ?? `user-${randomUUID().slice(0, 8)}@test.dev`,
    password: overrides.password ?? "password123",
  };
  const res = await request(app).post("/api/auth/register").send(body).expect(201);
  const header = { Authorization: `Bearer ${res.body.token}` };
  const as = {
    get: (url) => request(app).get(url).set(header),
    post: (url, data) => request(app).post(url).set(header).send(data),
    patch: (url, data) => request(app).patch(url).set(header).send(data),
    put: (url, data) => request(app).put(url).set(header).send(data),
    delete: (url) => request(app).delete(url).set(header),
  };
  return { user: res.body.user, jwt: res.body.token, password: body.password, as };
}
