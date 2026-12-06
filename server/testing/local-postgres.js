import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import EmbeddedPostgres from "embedded-postgres";

// Starts a Postgres cluster under server/.pgdata/<name>.
// Used for local development (scripts/local-db.js) and the test suite.
export async function startLocalPostgres({ name = "dev", port = 5433, persistent = true } = {}) {
  const databaseDir = fileURLToPath(new URL(`../.pgdata/${name}`, import.meta.url));
  const pg = new EmbeddedPostgres({ databaseDir, port, user: "postgres", password: "postgres", persistent, onLog: () => {} });
  if (!existsSync(`${databaseDir}/PG_VERSION`)) await pg.initialise();
  await pg.start();
  return {
    pg,
    url: (db) => `postgres://postgres:postgres@localhost:${port}/${db}`,
    async ensureDatabase(db) {
      const client = pg.getPgClient();
      await client.connect();
      try {
        const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [db]);
        if (!rowCount) await client.query(`CREATE DATABASE "${db}"`);
      } finally {
        await client.end();
      }
    },
    stop: () => pg.stop(),
  };
}

export async function startDevDatabase() {
  const local = await startLocalPostgres();
  try {
    await local.ensureDatabase("taskflow");
    return local;
  } catch (err) {
    await local.stop();
    throw err;
  }
}
