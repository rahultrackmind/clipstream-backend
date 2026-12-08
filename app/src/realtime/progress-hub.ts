import { progressChannel } from "../contracts/video-jobs";
import { redisConnection } from "../queue/redis";

type Listener = (msg: Record<string, unknown>) => void;
const subscriber = redisConnection();
const publisher = redisConnection();
const listeners = new Map<string, Set<Listener>>();

subscriber.on("message", (channel, raw) => {
  const set = listeners.get(channel);
  if (!set) return;
  let msg: Record<string, unknown>;
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }
  for (const fn of set) fn(msg);
});
export function subscribeToVideo(videoId: string, fn: Listener) {
  const channel = progressChannel(videoId);
  let set = listeners.get(channel);
  if (!set) {
    set = new Set();
    listeners.set(channel, set);
    void subscriber.subscribe(channel);
  }
  set.add(fn);
  const mine = set;
  return () => {
    mine.delete(fn);
    if (mine.size === 0) {
      listeners.delete(channel);
      void subscriber.unsubscribe(channel);
    }
  };
}

export async function publishStatus(
  videoId: string,
  status: string,
  reason?: string,
) {
  await publisher.publish(
    progressChannel(videoId),
    JSON.stringify({ kind: "status", status, reason }),
  );
}
