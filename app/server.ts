import { createApp } from "./app.js";
import { env } from "./config/env";
import { pool } from "./db/pool";
import { startVideoEventsConsumer } from "./modules/videos/video-events.consumer";
import { startRequeueStuck } from "./maintenance/requeue-stuck";

async function main() {
  const app = createApp();
  const server = app.listen(env.port, () =>
    console.log(`API listening on ${env.port}`),
  );
  const workers = [startVideoEventsConsumer(), await startRequeueStuck()];

  const shutdown = async () => {
    server.close();
    await Promise.all(workers.map((w) => w.close()));
    await pool.end();
    process.exit(0);
  };
  process.on("SIGTERM", () => void shutdown());
  process.on("SIGINT", () => void shutdown());
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
