import { Worker } from "bullmq";
import {
  EVENTS_QUEUE,
  videoEventSchema,
  type VideoEvent,
} from "../../contracts/video-jobs.js";
import { redisConnection } from "../../queue/redis.js";
import { publishStatus } from "../../realtime/progress-hub.js";
import * as videos from "./videos.repository.js";

async function apply(e: VideoEvent): Promise<boolean> {
  switch (e.type) {
    case "started":
      return videos.markProcessing(e.videoId);
    case "completed":
      return videos.markReady(e.videoId, e);
    case "failed":
      return videos.markProcessingFailed(e.videoId, e.reason);
  }
}
const statusFor = {
  started: "processing",
  completed: "ready",
  failed: "failed",
} as const;

export function startVideoEventsConsumer() {
  return new Worker(
    EVENTS_QUEUE,
    async (job) => {
      const event = videoEventSchema.parse(job.data);
      const changed = await apply(event);
      if (changed) {
        await publishStatus(
          event.videoId,
          statusFor[event.type],
          event.type === "failed" ? event.reason : undefined,
        );
      }
      return { changed };
    },
    { connection: redisConnection(), concurrency: 5 },
  );
}
