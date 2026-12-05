// Loads demo accounts and boards. Safe to re-run: demo data is replaced.
import { migrate } from "../src/db/migrate.js";
import { pool, transaction } from "../src/db/pool.js";
import { DEMO_PASSWORD, seedDemo } from "../src/db/seed.js";

try {
  await migrate();
  const result = await transaction((db) => seedDemo(db));
  console.log(`Seeded ${result.boards} boards. Sign in with any of these (password "${DEMO_PASSWORD}"):`);
  result.users.forEach((u) => console.log(`  ${u.email}`));
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
