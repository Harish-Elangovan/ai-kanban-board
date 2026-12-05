import http from "node:http";
import { config } from "./config.js";
import { createApp } from "./app.js";
import { migrate } from "./db/migrate.js";
import { attachRealtime, closeRealtime } from "./realtime.js";

const server = http.createServer(createApp());
attachRealtime(server, { origins: config.corsOrigins });

await migrate();
server.listen(config.PORT, () => {
  console.log(`Taskflow API listening on http://localhost:${config.PORT}`);
});

function shutdown() {
  closeRealtime();
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
