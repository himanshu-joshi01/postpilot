import { db } from "@/lib/db";

// Read helpers used by the server components. Every query is scoped by orgId.

export async function getAccounts(orgId: string) {
  return db.socialAccount.findMany({
    where: { orgId },
    orderBy: { createdAt: "asc" },
  });
}

export async function getPosts(orgId: string, status?: string) {
  return db.post.findMany({
    where: { orgId, ...(status ? { status } : {}) },
    include: { targets: { include: { account: true } } },
    orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }],
  });
}

export async function getUpcoming(orgId: string, limit = 5) {
  return db.post.findMany({
    where: { orgId, status: "scheduled", scheduledAt: { not: null } },
    include: { targets: { include: { account: true } } },
    orderBy: { scheduledAt: "asc" },
    take: limit,
  });
}

export async function getRecentPublished(orgId: string, limit = 4) {
  return db.post.findMany({
    where: { orgId, status: "published" },
    include: { targets: { include: { account: true } } },
    orderBy: { scheduledAt: "desc" },
    take: limit,
  });
}

export async function getDashboardStats(orgId: string) {
  const [scheduled, published, drafts, accounts, targets] = await Promise.all([
    db.post.count({ where: { orgId, status: "scheduled" } }),
    db.post.count({ where: { orgId, status: "published" } }),
    db.post.count({ where: { orgId, status: "draft" } }),
    db.socialAccount.count({ where: { orgId, status: "connected" } }),
    db.postTarget.findMany({
      where: { post: { orgId }, status: "published" },
      select: { likes: true, comments: true, shares: true, impressions: true },
    }),
  ]);

  const engagement = targets.reduce(
    (acc, t) => ({
      likes: acc.likes + t.likes,
      comments: acc.comments + t.comments,
      shares: acc.shares + t.shares,
      impressions: acc.impressions + t.impressions,
    }),
    { likes: 0, comments: 0, shares: 0, impressions: 0 },
  );

  return { scheduled, published, drafts, accounts, engagement };
}

export async function getAnalytics(orgId: string) {
  const targets = await db.postTarget.findMany({
    where: { post: { orgId }, status: "published" },
    include: { post: true },
    orderBy: { publishedAt: "desc" },
  });

  const byPlatform = new Map<
    string,
    { posts: number; impressions: number; engagement: number }
  >();
  for (const t of targets) {
    const cur = byPlatform.get(t.platform) ?? {
      posts: 0,
      impressions: 0,
      engagement: 0,
    };
    cur.posts += 1;
    cur.impressions += t.impressions;
    cur.engagement += t.likes + t.comments + t.shares;
    byPlatform.set(t.platform, cur);
  }

  return { targets, byPlatform };
}
