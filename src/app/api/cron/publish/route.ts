import { NextResponse } from "next/server";
import { publishDuePosts } from "@/lib/publish";

// POST /api/cron/publish — publish any posts whose scheduled time has arrived.
//
// Protected by CRON_SECRET. Trigger it from the in-repo worker (node-cron),
// a platform cron (Vercel Cron, GitHub Actions), or an external scheduler.
// Authorization: Bearer <CRON_SECRET>
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret) {
    return NextResponse.json(
      { error: "Cron publishing is not configured." },
      { status: 503 },
    );
  }
  if (auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await publishDuePosts();
  return NextResponse.json({ ok: true, ...result });
}
