import { startLocalPostgres } from "../testing/local-postgres.js";

// Runs a local Postgres for development until you press Ctrl+C.
const local = await startLocalPostgres({ name: "dev", port: 5433 });
await local.ensureDatabase("taskflow");
console.log(`Local Postgres ready: ${local.url("taskflow")}`);

const stop = async () => {
  await local.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
