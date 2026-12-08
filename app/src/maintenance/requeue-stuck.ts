import { Queue, Worker } from "bullmq";
import { redisConnection } from "../queue/redis.js";
import { enqueueProcessing } from "../queue/queues.js";
import * as videos from "../modules/videos/videos.repository.js";

const QUEUE = "maintenance";

export async function startRequeueStuck() {
  const queue = new Queue(QUEUE, { connection: redisConnection() });
  await queue.upsertJobScheduler(
    "requeue-stuck",
    { every: 60_000 },
    { name: "requeue-stuck" },
  );

  return new Worker(
    QUEUE,
    async () => {
      const stuck = await videos.findStuckUploaded(2);
      for (const v of stuck) await enqueueProcessing(v.id, v.raw_key);
      return { requeued: stuck.length };
    },
    { connection: redisConnection() },
  );
}
