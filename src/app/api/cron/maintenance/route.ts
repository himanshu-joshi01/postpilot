import { NextResponse } from "next/server";
import { refreshDueTokens } from "@/lib/tokens";
import { syncAnalytics } from "@/lib/analytics-sync";

// POST /api/cron/maintenance — refresh due OAuth tokens and sync analytics.
//
// Runs the same engines as the worker's repeatable jobs. Exposed over HTTP so a
// platform cron (Vercel Cron, GitHub Actions) can drive maintenance without a
// long-running worker. Protected by CRON_SECRET.
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (secret && auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [tokens, analytics] = await Promise.all([
    refreshDueTokens(),
    syncAnalytics(),
  ]);
  return NextResponse.json({ ok: true, tokens, analytics });
}
