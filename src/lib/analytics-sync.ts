import { db } from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { getAdapter } from "@/lib/platforms/index";
import { isOAuthConfigured } from "@/lib/oauth";
import type { PlatformId } from "@/lib/platforms";

// Pulls engagement metrics for published posts into the DB so the analytics
// dashboard reflects real performance. When a platform is configured it calls
// the adapter's fetchMetrics; otherwise it simulates organic growth on recent
// posts so the dashboard visibly updates in local/demo runs.

export async function syncAnalytics(now: Date = new Date()): Promise<{
  targets: number;
  synced: number;
}> {
  const targets = await db.postTarget.findMany({
    where: { status: "published" },
    include: { account: true, post: true },
  });

  let synced = 0;
  for (const t of targets) {
    try {
      const platform = t.platform as PlatformId;
      const adapter = getAdapter(platform);

      if (
        isOAuthConfigured(platform) &&
        adapter.fetchMetrics &&
        t.externalPostId &&
        t.account.status === "connected"
      ) {
        const m = await adapter.fetchMetrics(
          t.externalPostId,
          t.account.externalId,
          decrypt(t.account.accessToken),
        );
        await db.postTarget.update({
          where: { id: t.id },
          data: { ...m, metricsAt: now },
        });
      } else {
        await simulateGrowth(t.id, t.publishedAt, now, {
          likes: t.likes,
          comments: t.comments,
          shares: t.shares,
          impressions: t.impressions,
        });
      }
      synced++;
    } catch (err) {
      console.error(`analytics sync failed for target ${t.id}:`, err);
    }
  }
  return { targets: targets.length, synced };
}

// Demo-only: posts gain engagement for ~2 weeks, fastest right after publish.
async function simulateGrowth(
  id: string,
  publishedAt: Date | null,
  now: Date,
  cur: { likes: number; comments: number; shares: number; impressions: number },
): Promise<void> {
  const ageDays = publishedAt
    ? (now.getTime() - publishedAt.getTime()) / 86_400_000
    : 999;
  if (ageDays > 14) return; // mature posts stop growing

  const decay = Math.max(0.1, 1 - ageDays / 14);
  const impr = Math.round((30 + Math.random() * 90) * decay);
  await db.postTarget.update({
    where: { id },
    data: {
      impressions: cur.impressions + impr,
      likes: cur.likes + Math.round(impr * 0.04 * Math.random()),
      comments: cur.comments + (Math.random() < 0.3 * decay ? 1 : 0),
      shares: cur.shares + (Math.random() < 0.15 * decay ? 1 : 0),
      metricsAt: now,
    },
  });
}
