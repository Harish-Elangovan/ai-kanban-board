import http from "node:http";
import { config } from "./config.js";
import { createApp } from "./app.js";
import { migrate } from "./db/migrate.js";

const server = http.createServer(createApp());

await migrate();
server.listen(config.PORT, () => {
  console.log(`Taskflow API listening on http://localhost:${config.PORT}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
