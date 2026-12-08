import { Queue } from "bullmq";
import { PROCESS_QUEUE, processJobSchema } from "../contracts/video-jobs.js";
import { redisConnection } from "./redis.js";

export const processQueue = new Queue(PROCESS_QUEUE, {
  connection: redisConnection(),
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: "exponential", delay: 10_000 },
    removeOnComplete: { age: 24 * 3600 },
    removeOnFail: { age: 7 * 24 * 3600 },
  },
});
export async function enqueueProcessing(videoId: string, rawKey: string) {
  const data = processJobSchema.parse({ v: 1, videoId, rawKey });
  await processQueue.add("process", data, { jobId: videoId });
}
