import { db } from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { getAdapter } from "@/lib/platforms/index";
import { sendPublishFailureEmail } from "@/lib/email";
import { NonRetryablePublishError } from "@/lib/platforms/adapter";

// The publishing engine. Shared by the background worker (worker/scheduler.ts)
// and the cron route (/api/cron/publish) so both paths behave identically.

const MAX_ATTEMPTS = 3;

/** Find scheduled posts whose time has arrived and publish each target. */
export async function publishDuePosts(now: Date = new Date()): Promise<{
  processed: number;
  published: number;
  failed: number;
}> {
  const duePosts = await db.post.findMany({
    where: {
      status: { in: ["scheduled", "publishing", "partial"] },
      scheduledAt: { lte: now },
    },
    include: { targets: true },
  });

  let published = 0;
  let failed = 0;

  for (const post of duePosts) {
    await db.post.update({
      where: { id: post.id },
      data: { status: "publishing" },
    });

    for (const target of post.targets) {
      if (target.status === "published" || target.attempts >= MAX_ATTEMPTS) {
        continue;
      }
      const ok = await publishTarget(target.id);
      if (ok) published++;
      else failed++;
    }

    await rollUpPostStatus(post.id);
    await notifyIfFailed(post.id);
  }

  return { processed: duePosts.length, published, failed };
}

/**
 * Publish a single post's pending targets. This is what the BullMQ worker calls
 * when a scheduled job fires (the schedule delay already guarantees it's due).
 */
export async function publishPost(postId: string): Promise<void> {
  const post = await db.post.findUnique({
    where: { id: postId },
    include: { targets: true },
  });
  if (!post || post.status === "published") return;

  await db.post.update({
    where: { id: postId },
    data: { status: "publishing" },
  });

  for (const target of post.targets) {
    if (target.status === "published" || target.attempts >= MAX_ATTEMPTS) {
      continue;
    }
    await publishTarget(target.id);
  }

  await rollUpPostStatus(postId);
  await notifyIfFailed(postId);
}

// Email the org owner the first time a post ends up failed or partial, so
// failures don't go unnoticed. The failureNotifiedAt flag makes this
// exactly-once regardless of how many times the post is processed.
async function notifyIfFailed(postId: string): Promise<void> {
  const post = await db.post.findUnique({
    where: { id: postId },
    include: {
      targets: true,
      organization: {
        include: { users: { orderBy: { createdAt: "asc" }, take: 1 } },
      },
    },
  });
  if (!post) return;
  if (post.status !== "failed" && post.status !== "partial") return;
  if (post.failureNotifiedAt) return; // already notified

  const failed = post.targets.filter((t) => t.status === "failed");
  const owner = post.organization.users[0];
  if (failed.length === 0 || !owner) return;

  // Claim the notification slot first so concurrent workers don't double-send.
  await db.post.update({
    where: { id: postId },
    data: { failureNotifiedAt: new Date() },
  });

  try {
    await sendPublishFailureEmail(
      owner.email,
      post.content.slice(0, 60),
      failed.map((t) => `${t.platform}: ${t.error ?? "failed"}`),
    );
  } catch (err) {
    console.error("failure notification email failed:", err);
  }
}

/** Derive a post's status from the state of its targets. */
async function rollUpPostStatus(postId: string): Promise<void> {
  const targets = await db.postTarget.findMany({ where: { postId } });
  const allPublished = targets.every((t) => t.status === "published");
  const anyPublished = targets.some((t) => t.status === "published");
  const anyPending = targets.some(
    (t) => t.status === "pending" || t.status === "publishing",
  );
  await db.post.update({
    where: { id: postId },
    data: {
      status: allPublished
        ? "published"
        : anyPending
          ? "publishing"
          : anyPublished
            ? "partial"
            : "failed",
    },
  });
}

/** Publish a single target. Returns true on success. Records errors in-row. */
export async function publishTarget(targetId: string): Promise<boolean> {
  const target = await db.postTarget.findUnique({
    where: { id: targetId },
    include: { post: true, account: true },
  });
  if (!target) return false;

  await db.postTarget.update({
    where: { id: targetId },
    data: { status: "publishing", attempts: { increment: 1 } },
  });

  try {
    if (target.account.status !== "connected") {
      throw new Error(`Account ${target.account.displayName} is not connected.`);
    }

    const adapter = getAdapter(target.platform);
    const text = target.contentOverride ?? target.post.content;
    const mediaUrls: string[] = JSON.parse(target.post.mediaUrls || "[]");

    const result = await adapter.publish({
      text,
      mediaUrls,
      externalId: target.account.externalId,
      accessToken: decrypt(target.account.accessToken),
    });

    await db.postTarget.update({
      where: { id: targetId },
      data: {
        status: "published",
        externalPostId: result.externalPostId,
        permalink: result.permalink,
        publishedAt: new Date(),
        error: null,
      },
    });
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db.postTarget.update({
      where: { id: targetId },
      data: {
        status: "failed",
        error: message.slice(0, 500),
        ...(err instanceof NonRetryablePublishError
          ? { attempts: MAX_ATTEMPTS }
          : {}),
      },
    });
    return false;
  }
}
