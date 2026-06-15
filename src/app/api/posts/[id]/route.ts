import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOptionalSession } from "@/lib/session";
import { dequeuePost, enqueuePost } from "@/lib/queue";

// PATCH /api/posts/:id — update content/schedule/status.
export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/posts/[id]">,
) {
  const session = await getOptionalSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;
  const body = await request.json();

  const existing = await db.post.findFirst({
    where: { id, orgId: session.orgId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const post = await db.post.update({
    where: { id },
    data: {
      ...(body.content !== undefined ? { content: body.content } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.scheduledAt !== undefined
        ? { scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null }
        : {}),
    },
  });

  // Keep the queue in sync with the new schedule/status.
  try {
    if (post.status === "scheduled" && post.scheduledAt) {
      await enqueuePost(post.id, post.scheduledAt);
    } else {
      await dequeuePost(post.id);
    }
  } catch (err) {
    console.error("queue sync on update failed:", err);
  }

  return NextResponse.json(post);
}

// DELETE /api/posts/:id
export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/posts/[id]">,
) {
  const session = await getOptionalSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;

  const existing = await db.post.findFirst({
    where: { id, orgId: session.orgId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  await db.post.delete({ where: { id } });
  await dequeuePost(id).catch(() => {});
  return NextResponse.json({ ok: true });
}
