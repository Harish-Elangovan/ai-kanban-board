import { fileURLToPath } from "node:url";
import concurrently from "concurrently";
import { config } from "../src/config.js";
import { pool } from "../src/db/pool.js";

async function startStack() {
  let local;

  try {
    const database = new URL(config.DATABASE_URL);
    const embedded = ["postgres:", "postgresql:"].includes(database.protocol) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(database.hostname) &&
      database.port === "5433" && database.pathname === "/taskflow";

    if (embedded) {
      const { startDevDatabase } = await import("../testing/local-postgres.js");
      local = await startDevDatabase();
      console.log("Local Postgres ready on port 5433");
    }

    // Check the configured connection, not only whether the Postgres port is open.
    try {
      await pool.query("SELECT 1");
    } finally {
      await pool.end();
    }

    const { result } = concurrently(
      [
        { name: "api", command: "npm run dev" },
        {
          name: "client",
          command: "npm run dev -- --strictPort",
          cwd: fileURLToPath(new URL("../../client/", import.meta.url)),
          env: { API_PROXY_TARGET: `http://localhost:${config.PORT}` },
        },
      ],
      { killOthersOn: ["success", "failure"] },
    );

    try {
      await result;
    } catch {
      // The runner has already logged the command and its exit status.
      process.exitCode = 1;
    }
  } finally {
    await local?.stop();
  }
}

try {
  await startStack();
} catch (err) {
  console.error("Could not start the dev stack:", err?.message ?? "Local Postgres failed to start.");
  process.exitCode = 1;
}
