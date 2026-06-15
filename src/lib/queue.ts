import { Queue, type ConnectionOptions } from "bullmq";

// BullMQ publish queue. Posts are enqueued as delayed jobs at schedule time;
// the worker (worker/scheduler.ts) processes them with retries + backoff. A
// repeatable "reconcile" job sweeps the DB as a safety net for anything that
// wasn't enqueued (e.g. created while Redis was briefly unreachable).

export const PUBLISH_QUEUE = "publish";
export const JOB_PUBLISH_POST = "publish-post";
export const JOB_RECONCILE = "reconcile";
export const JOB_REFRESH_TOKENS = "refresh-tokens";
export const JOB_SYNC_ANALYTICS = "sync-analytics";

// Return connection options (not an ioredis instance) so BullMQ owns its own
// client — avoids the dual-ioredis type clash and lets the Worker open the
// separate blocking connection it needs.
export function redisConnection(): ConnectionOptions {
  const url = new URL(process.env.REDIS_URL ?? "redis://localhost:6379");
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password || undefined,
    maxRetriesPerRequest: null,
  };
}

// Cache the Queue across hot reloads in the Next server process.
const globalForQueue = globalThis as unknown as {
  publishQueue: Queue | undefined;
};

export function getPublishQueue(): Queue {
  if (!globalForQueue.publishQueue) {
    globalForQueue.publishQueue = new Queue(PUBLISH_QUEUE, {
      connection: redisConnection(),
    });
  }
  return globalForQueue.publishQueue;
}

const RETRY_OPTS = {
  attempts: 3,
  backoff: { type: "exponential" as const, delay: 30_000 },
  removeOnComplete: true,
  removeOnFail: 100,
};

// BullMQ job ids may not contain ":".
const jobIdFor = (postId: string) => `post-${postId}`;

/** Enqueue a post to publish at `scheduledAt` (or immediately if in the past). */
export async function enqueuePost(
  postId: string,
  scheduledAt: Date,
): Promise<void> {
  const delay = Math.max(0, scheduledAt.getTime() - Date.now());
  const queue = getPublishQueue();
  // jobId dedupes; remove any existing job first so re-scheduling takes effect.
  await queue.remove(jobIdFor(postId)).catch(() => {});
  await queue.add(
    JOB_PUBLISH_POST,
    { postId },
    { ...RETRY_OPTS, delay, jobId: jobIdFor(postId) },
  );
}

/** Remove a scheduled job (e.g. when a post is deleted or unscheduled). */
export async function dequeuePost(postId: string): Promise<void> {
  await getPublishQueue()
    .remove(jobIdFor(postId))
    .catch(() => {});
}
