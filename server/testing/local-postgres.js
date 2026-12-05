import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import EmbeddedPostgres from "embedded-postgres";

// Spins up a throwaway-friendly Postgres cluster under server/.pgdata/<name>.
// Used for local development (scripts/local-db.js) and the test suite.
export async function startLocalPostgres({ name = "dev", port = 5433 } = {}) {
  const databaseDir = fileURLToPath(new URL(`../.pgdata/${name}`, import.meta.url));
  const pg = new EmbeddedPostgres({ databaseDir, port, user: "postgres", password: "postgres", persistent: true, onLog: () => {} });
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
    async dropDatabase(db) {
      const client = pg.getPgClient();
      await client.connect();
      try {
        await client.query(`DROP DATABASE IF EXISTS "${db}" WITH (FORCE)`);
      } finally {
        await client.end();
      }
    },
    stop: () => pg.stop(),
  };
}
