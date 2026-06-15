import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOptionalSession } from "@/lib/session";
import { validateForPlatform, type PlatformId } from "@/lib/platforms";
import { enqueuePost } from "@/lib/queue";

interface SlotInput {
  content: string;
  scheduledAt: string;
}

// POST /api/posts/batch — create many scheduled posts in one go (weekly/batch
// scheduling). Each slot becomes its own Post fanned out to the same target
// accounts and shares the same media. Slots can carry distinct content (AI
// series mode) or repeat the same text.
export async function POST(request: Request) {
  const session = await getOptionalSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const mediaUrls: string[] = Array.isArray(body.mediaUrls) ? body.mediaUrls : [];
  const accountIds: string[] = Array.isArray(body.accountIds)
    ? body.accountIds
    : [];
  const rawSlots: SlotInput[] = Array.isArray(body.slots) ? body.slots : [];

  // Normalize + drop empty/invalid slots.
  const slots = rawSlots
    .map((s) => ({
      content: (s?.content ?? "").trim(),
      scheduledAt: s?.scheduledAt ? new Date(s.scheduledAt) : null,
    }))
    .filter(
      (s): s is { content: string; scheduledAt: Date } =>
        s.content.length > 0 &&
        s.scheduledAt instanceof Date &&
        !isNaN(s.scheduledAt.getTime()),
    );

  if (slots.length === 0) {
    return NextResponse.json(
      { error: "No valid time slots to schedule." },
      { status: 400 },
    );
  }
  if (accountIds.length === 0) {
    return NextResponse.json(
      { error: "Select at least one account." },
      { status: 400 },
    );
  }

  // Verify accounts belong to this org, then validate every slot's content
  // against each target platform up front (fail the whole batch on any error).
  const accounts = await db.socialAccount.findMany({
    where: { id: { in: accountIds }, orgId: session.orgId },
  });
  if (accounts.length === 0) {
    return NextResponse.json(
      { error: "None of the selected accounts were found." },
      { status: 400 },
    );
  }
  for (const slot of slots) {
    for (const account of accounts) {
      const err = validateForPlatform(
        account.platform as PlatformId,
        slot.content,
        mediaUrls.length,
      );
      if (err) return NextResponse.json({ error: err }, { status: 400 });
    }
  }

  const media = JSON.stringify(mediaUrls);

  // Create each post (with its targets). Done sequentially so a failure surfaces
  // clearly; the set is small (<= ~28).
  const created = [];
  for (const slot of slots) {
    const post = await db.post.create({
      data: {
        orgId: session.orgId,
        authorId: session.userId,
        content: slot.content,
        mediaUrls: media,
        status: "scheduled",
        scheduledAt: slot.scheduledAt,
        targets: {
          create: accounts.map((a) => ({
            socialAccountId: a.id,
            platform: a.platform,
          })),
        },
      },
    });
    created.push(post);
  }

  // Enqueue delayed publish jobs. If Redis is down the posts are still saved as
  // "scheduled" and the worker's reconcile sweep will pick them up.
  for (const post of created) {
    if (post.scheduledAt) {
      try {
        await enqueuePost(post.id, post.scheduledAt);
      } catch (err) {
        console.error("enqueuePost failed (reconcile sweep will recover):", err);
      }
    }
  }

  return NextResponse.json({ count: created.length }, { status: 201 });
}
