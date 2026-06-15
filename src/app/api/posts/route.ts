import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOptionalSession } from "@/lib/session";
import { validateForPlatform, type PlatformId } from "@/lib/platforms";
import { enqueuePost } from "@/lib/queue";

// GET /api/posts — list posts for the current org.
export async function GET() {
  const session = await getOptionalSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const posts = await db.post.findMany({
    where: { orgId: session.orgId },
    include: { targets: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(posts);
}

// POST /api/posts — create a draft/scheduled post fanned out to target accounts.
export async function POST(request: Request) {
  const session = await getOptionalSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json();

  const content: string = (body.content ?? "").trim();
  const mediaUrls: string[] = Array.isArray(body.mediaUrls)
    ? body.mediaUrls
    : [];
  const accountIds: string[] = Array.isArray(body.accountIds)
    ? body.accountIds
    : [];
  const status: string = body.status === "draft" ? "draft" : "scheduled";
  const scheduledAt: Date | null = body.scheduledAt
    ? new Date(body.scheduledAt)
    : status === "scheduled"
      ? new Date()
      : null;

  if (!content) {
    return NextResponse.json({ error: "Content is required." }, { status: 400 });
  }
  if (status === "scheduled" && accountIds.length === 0) {
    return NextResponse.json(
      { error: "Select at least one account." },
      { status: 400 },
    );
  }

  // Verify accounts belong to this org and validate per-platform rules.
  const accounts = await db.socialAccount.findMany({
    where: { id: { in: accountIds }, orgId: session.orgId },
  });
  for (const account of accounts) {
    const err = validateForPlatform(
      account.platform as PlatformId,
      content,
      mediaUrls.length,
    );
    if (err) return NextResponse.json({ error: err }, { status: 400 });
  }

  const post = await db.post.create({
    data: {
      orgId: session.orgId,
      authorId: session.userId,
      content,
      mediaUrls: JSON.stringify(mediaUrls),
      status,
      scheduledAt,
      targets: {
        create: accounts.map((a) => ({
          socialAccountId: a.id,
          platform: a.platform,
        })),
      },
    },
    include: { targets: true },
  });

  // Enqueue a delayed publish job. If Redis is unreachable the post is still
  // saved as "scheduled" and the worker's reconcile sweep will pick it up.
  if (post.status === "scheduled" && post.scheduledAt) {
    try {
      await enqueuePost(post.id, post.scheduledAt);
    } catch (err) {
      console.error("enqueuePost failed (reconcile sweep will recover):", err);
    }
  }

  return NextResponse.json(post, { status: 201 });
}
