import { after, before } from "node:test";
import { randomUUID } from "node:crypto";
import { startLocalPostgres } from "./local-postgres.js";

// Call at the top of an integration test file. Starts the test cluster,
// creates an isolated database, migrates it, and returns lazily-imported modules.
export function useTestDatabase() {
  const dbName = `test_${randomUUID().replaceAll("-", "")}`;
  const ctx = {};
  let local;

  before(async () => {
    local = await startLocalPostgres({ name: "test", port: Number(process.env.TEST_PG_PORT ?? 5434) });
    await local.ensureDatabase(dbName);
    process.env.DATABASE_URL = local.url(dbName);
    process.env.JWT_SECRET ??= "test-secret-at-least-16";
    process.env.GEMINI_API_KEY = "";
    const { migrate } = await import("../src/db/migrate.js");
    await migrate();
    ctx.db = await import("../src/db/pool.js");
    const { createApp } = await import("../src/app.js");
    ctx.app = createApp();
  });

  after(async () => {
    await ctx.db?.pool.end();
    await local?.dropDatabase(dbName);
    await local?.stop();
  });

  return ctx;
}
