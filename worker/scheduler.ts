import { config } from "dotenv";
config();

import { Queue, Worker, type Job } from "bullmq";
import {
  PUBLISH_QUEUE,
  JOB_PUBLISH_POST,
  JOB_RECONCILE,
  JOB_REFRESH_TOKENS,
  JOB_SYNC_ANALYTICS,
  redisConnection,
} from "../src/lib/queue";
import { publishPost, publishDuePosts } from "../src/lib/publish";
import { refreshDueTokens } from "../src/lib/tokens";
import { syncAnalytics } from "../src/lib/analytics-sync";

// PostPilot publishing worker (BullMQ).
//
//   • publish-post jobs  — fired at a post's scheduled time. Retried up to 3×
//     with exponential backoff (configured on the queue when enqueued).
//   • reconcile job      — repeats every minute as a safety net: publishes any
//     due post that, for whatever reason, has no live job (e.g. enqueued while
//     Redis was down, or scheduled before the queue existed).
//
// Run multiple replicas of this process to scale throughput; BullMQ distributes
// jobs across them and guarantees a job runs on only one worker at a time.

const CONCURRENCY = Number(process.env.WORKER_CONCURRENCY ?? 5);

const worker = new Worker(
  PUBLISH_QUEUE,
  async (job: Job) => {
    if (job.name === JOB_PUBLISH_POST) {
      const { postId } = job.data as { postId: string };
      console.log(`[worker] publishing post ${postId}`);
      await publishPost(postId);
    } else if (job.name === JOB_RECONCILE) {
      const r = await publishDuePosts();
      if (r.processed > 0) {
        console.log(
          `[worker] reconcile: processed=${r.processed} published=${r.published} failed=${r.failed}`,
        );
      }
    } else if (job.name === JOB_REFRESH_TOKENS) {
      const r = await refreshDueTokens();
      if (r.checked > 0) {
        console.log(
          `[worker] token refresh: checked=${r.checked} refreshed=${r.refreshed} expired=${r.expired}`,
        );
      }
    } else if (job.name === JOB_SYNC_ANALYTICS) {
      const r = await syncAnalytics();
      if (r.targets > 0) {
        console.log(`[worker] analytics sync: synced=${r.synced}/${r.targets}`);
      }
    }
  },
  { connection: redisConnection(), concurrency: CONCURRENCY },
);

worker.on("failed", (job, err) => {
  console.error(
    `[worker] job ${job?.id} failed (attempt ${job?.attemptsMade}): ${err.message}`,
  );
});
worker.on("completed", (job) => {
  if (job.name === JOB_PUBLISH_POST) {
    console.log(`[worker] job ${job.id} completed`);
  }
});

// Register the repeatable reconcile sweep.
const queue = new Queue(PUBLISH_QUEUE, { connection: redisConnection() });

async function bootstrap() {
  await queue.add(
    JOB_RECONCILE,
    {},
    { repeat: { every: 60_000 }, jobId: JOB_RECONCILE, removeOnComplete: true },
  );
  // Refresh OAuth tokens hourly; sync analytics every 15 minutes.
  await queue.add(
    JOB_REFRESH_TOKENS,
    {},
    { repeat: { every: 3_600_000 }, jobId: JOB_REFRESH_TOKENS, removeOnComplete: true },
  );
  await queue.add(
    JOB_SYNC_ANALYTICS,
    {},
    { repeat: { every: 900_000 }, jobId: JOB_SYNC_ANALYTICS, removeOnComplete: true },
  );
  console.log(
    `[worker] PostPilot worker started (concurrency=${CONCURRENCY}). Jobs: publish, reconcile, refresh-tokens, sync-analytics.`,
  );
}
void bootstrap();

async function shutdown() {
  console.log("[worker] shutting down…");
  await worker.close();
  await queue.close();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
