import { NextResponse } from "next/server";
import { publishDuePosts } from "@/lib/publish";
import { authorizeCronRequest } from "@/lib/cron-auth";

// POST /api/cron/publish - publish any posts whose scheduled time has arrived.
//
// Protected by CRON_SECRET. Trigger it from the in-repo worker (node-cron),
// a platform cron (Vercel Cron, GitHub Actions), or an external scheduler.
// Authorization: Bearer <CRON_SECRET>
export async function POST(request: Request) {
  const authorization = authorizeCronRequest(
    process.env.CRON_SECRET,
    request.headers.get("authorization"),
  );
  if (!authorization.authorized) {
    return NextResponse.json(
      { error: authorization.error },
      { status: authorization.status },
    );
  }

  const result = await publishDuePosts();
  return NextResponse.json({ ok: true, ...result });
}
