import { db } from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { getAdapter } from "@/lib/platforms/index";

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

    // Roll the post status up from its targets.
    const targets = await db.postTarget.findMany({ where: { postId: post.id } });
    const allPublished = targets.every((t) => t.status === "published");
    const anyPublished = targets.some((t) => t.status === "published");
    const anyPending = targets.some(
      (t) => t.status === "pending" || t.status === "publishing",
    );
    await db.post.update({
      where: { id: post.id },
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

  return { processed: duePosts.length, published, failed };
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
      data: { status: "failed", error: message.slice(0, 500) },
    });
    return false;
  }
}
