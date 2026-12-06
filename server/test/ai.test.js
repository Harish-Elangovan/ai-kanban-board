import { test } from "node:test";
import assert from "node:assert/strict";
import { useTestDatabase } from "../testing/db.js";
import { signUp } from "../testing/api.js";

const ctx = useTestDatabase();
let ai, owner, outsider, board, cols, task;
const prompts = [];

function fakeProvider({ json, text } = {}) {
  return {
    json: async (prompt) => {
      prompts.push(prompt);
      return json ? json(prompt) : [];
    },
    text: async (prompt) => {
      prompts.push(prompt);
      return text ? text(prompt) : "";
    },
  };
}

test("setup", async () => {
  ai = await import("../src/services/ai.js");
  owner = await signUp(ctx.app, { name: "Owner" });
  outsider = await signUp(ctx.app, { name: "Outsider" });
  board = (await owner.as.post("/api/boards", { name: "Mobile app", description: "iOS + Android" })).body.board;
  cols = (await owner.as.get(`/api/boards/${board.id}`)).body.columns;
  task = (await owner.as.post(`/api/boards/${board.id}/tasks`, { column_id: cols[0].id, title: "Ship onboarding", due_date: "2001-01-01", priority: "urgent" })).body.task;
});

test("without GEMINI_API_KEY the AI endpoints explain they are disabled", async () => {
  const res = await owner.as.post(`/api/boards/${board.id}/ai/summary`, {}).expect(503);
  assert.match(res.body.error, /GEMINI_API_KEY/);
});

test("cleanSuggestions trims, de-duplicates, fixes priorities and caps the count", () => {
  const out = ai.cleanSuggestions(
    [{ title: "  A ", priority: "high" }, { title: "a", priority: "low" }, { title: "" }, { title: "B", description: 3, priority: "???" }, { title: "C" }],
    2
  );
  assert.deepEqual(out, [
    { title: "A", description: "", priority: "high" },
    { title: "B", description: "3", priority: "medium" },
  ]);
  assert.throws(() => ai.cleanSuggestions({ nope: true }, 3));
});

test("generate returns cleaned suggestions with board context in the prompt", async () => {
  ai.setAiProvider(
    fakeProvider({
      json: () => [
        { title: "Design referral screen", description: "Mockups", priority: "high" },
        { title: "Track invites", description: "Analytics", priority: "medium" },
        { title: "Extra", description: "", priority: "low" },
      ],
    })
  );
  const res = await owner.as.post(`/api/boards/${board.id}/ai/generate`, { goal: "Launch referrals", count: 2 }).expect(200);
  assert.deepEqual(res.body.tasks.map((t) => t.title), ["Design referral screen", "Track invites"]);
  const prompt = prompts.at(-1);
  assert.match(prompt, /Mobile app/);
  assert.match(prompt, /Ship onboarding/);
  assert.match(prompt, /Goal: Launch referrals/);
  assert.match(prompt, /exactly 2/);

  await owner.as.post(`/api/boards/${board.id}/ai/generate`, { goal: "x" }).expect(400);
  await owner.as.post(`/api/boards/${board.id}/ai/generate`, { goal: "valid goal", count: 50 }).expect(400);
  await outsider.as.post(`/api/boards/${board.id}/ai/generate`, { goal: "Launch referrals" }).expect(404);
});

test("breakdown suggests subtasks for a task on the board", async () => {
  ai.setAiProvider(fakeProvider({ json: () => [{ title: "Write copy", description: "", priority: "high" }] }));
  const res = await owner.as.post(`/api/boards/${board.id}/ai/breakdown`, { task_id: task.id }).expect(200);
  assert.deepEqual(res.body.subtasks, [{ title: "Write copy", description: "", priority: "high" }]);
  assert.match(prompts.at(-1), /Task: Ship onboarding/);
  await owner.as.post(`/api/boards/${board.id}/ai/breakdown`, { task_id: board.id }).expect(404);
});

test("summary flags overdue work and returns markdown", async () => {
  ai.setAiProvider(fakeProvider({ text: () => "## Overview\nAll good." }));
  const res = await owner.as.post(`/api/boards/${board.id}/ai/summary`, {}).expect(200);
  assert.equal(res.body.summary, "## Overview\nAll good.");
  assert.match(prompts.at(-1), /Ship onboarding \[urgent, due 2001-01-01 \(OVERDUE\)\]/);
});

test("provider failures and bad output become a 502", async () => {
  ai.setAiProvider(fakeProvider({ json: () => { throw new Error("quota"); } }));
  const res = await owner.as.post(`/api/boards/${board.id}/ai/generate`, { goal: "Launch referrals" }).expect(502);
  assert.match(res.body.error, /try again/i);
  ai.setAiProvider(fakeProvider({ json: () => [{ title: "" }] }));
  await owner.as.post(`/api/boards/${board.id}/ai/generate`, { goal: "Launch referrals" }).expect(502);
});

test("non-retryable provider errors become a specific 503", async () => {
  const fail = (status, message) => fakeProvider({ text: () => { throw Object.assign(new Error(message), { status }); } });
  const cases = [
    [400, "API key not valid. Please pass a valid API key.", /API key was rejected/],
    [403, "Requests from this client are blocked.", /API key was rejected or is restricted/],
    [404, "models/x is not found", /model was not found/],
    [429, "Resource exhausted", /quota/],
    [400, "User location is not supported for the API use.", /region/],
  ];
  for (const [status, message, expected] of cases) {
    ai.setAiProvider(fail(status, message));
    const res = await owner.as.post(`/api/boards/${board.id}/ai/summary`, {}).expect(503);
    assert.match(res.body.error, expected);
    assert.doesNotMatch(res.body.error, new RegExp(message.slice(0, 15)));
  }
});

test("other provider failures expose only a status or network code", async () => {
  const fail = (err) => fakeProvider({ text: () => { throw err; } });
  ai.setAiProvider(fail(Object.assign(new Error("internal detail"), { status: 503 })));
  let res = await owner.as.post(`/api/boards/${board.id}/ai/summary`, {}).expect(502);
  assert.match(res.body.error, /\(provider: 503\)$/);
  assert.doesNotMatch(res.body.error, /internal detail/);
  ai.setAiProvider(fail(new TypeError("fetch failed", { cause: { code: "ETIMEDOUT" } })));
  res = await owner.as.post(`/api/boards/${board.id}/ai/summary`, {}).expect(502);
  assert.match(res.body.error, /\(provider: ETIMEDOUT\)$/);
  ai.setAiProvider(fail(Object.assign(new Error("Empty model response"), { code: "EMPTY_SAFETY" })));
  res = await owner.as.post(`/api/boards/${board.id}/ai/summary`, {}).expect(502);
  assert.match(res.body.error, /\(provider: EMPTY_SAFETY\)$/);
  ai.setAiProvider(fail(new SyntaxError("Unexpected token < in JSON")));
  res = await owner.as.post(`/api/boards/${board.id}/ai/summary`, {}).expect(502);
  assert.match(res.body.error, /\(provider: SyntaxError\)$/);
});

test("withFallback moves to the next model only on overload or quota errors", async (t) => {
  t.mock.method(console, "warn", () => {});
  const fail = (status) => Object.assign(new Error("x"), { status });
  const tried = [];
  const result = await ai.withFallback(["a", "b"], async (m) => {
    tried.push(m);
    if (m === "a") throw fail(503);
    return `from ${m}`;
  });
  assert.equal(result, "from b");
  assert.deepEqual(tried, ["a", "b"]);

  tried.length = 0;
  await assert.rejects(ai.withFallback(["a", "b"], async (m) => { tried.push(m); throw fail(400); }), { status: 400 });
  assert.deepEqual(tried, ["a"]);

  await assert.rejects(ai.withFallback(["a", "b"], async (m) => { throw fail(m === "a" ? 429 : 500); }), { status: 500 });

  const aborted = Object.assign(new Error("This operation was aborted"), { name: "AbortError" });
  assert.equal(await ai.withFallback(["a", "b"], async (m) => { if (m === "a") throw aborted; return m; }), "b");
  assert.equal(ai.providerError(aborted).status, 504);
});

test("AI endpoints are rate limited per user", async () => {
  ai.setAiProvider(fakeProvider({ text: () => "ok" }));
  const statuses = [];
  for (let i = 0; i < 20; i++) statuses.push((await owner.as.post(`/api/boards/${board.id}/ai/summary`, {})).status);
  assert.ok(statuses.includes(429));
  const limited = await owner.as.post(`/api/boards/${board.id}/ai/summary`, {}).expect(429);
  assert.ok(Number(limited.headers["retry-after"]) > 0);
});
