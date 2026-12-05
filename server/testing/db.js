import { after, before } from "node:test";
import { createServer } from "node:net";
import { startLocalPostgres } from "./local-postgres.js";

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = createServer().once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

// Call at the top of an integration test file. Starts a throwaway Postgres
// cluster for this file, migrates it, and exposes the app and db helpers.
export function useTestDatabase() {
  const ctx = {};
  let local;

  before(async () => {
    local = await startLocalPostgres({ name: `test-${process.pid}`, port: await freePort(), persistent: false });
    await local.ensureDatabase("taskflow_test");
    process.env.DATABASE_URL = local.url("taskflow_test");
    process.env.JWT_SECRET ??= "test-secret-at-least-16";
    process.env.GEMINI_API_KEY = "";
    const { migrate } = await import("../src/db/migrate.js");
    await migrate();
    ctx.db = await import("../src/db/pool.js");
    const { createApp } = await import("../src/app.js");
    ctx.app = createApp();
  });

  after(async () => {
    try {
      await ctx.db?.pool.end();
    } finally {
      await local?.stop();
    }
  });

  return ctx;
}
