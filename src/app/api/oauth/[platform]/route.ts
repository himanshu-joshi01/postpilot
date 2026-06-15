import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { encrypt } from "@/lib/crypto";
import { buildAuthorizeUrl, isOAuthConfigured } from "@/lib/oauth";
import { getPlatform, type PlatformId } from "@/lib/platforms";
import { maxAccountsFor } from "@/lib/billing";

// GET /api/oauth/:platform — start the connect flow.
//
// If provider credentials are configured, redirect into the real OAuth flow.
// Otherwise create a demo account so the product is usable end-to-end without
// completing platform app review.
export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/oauth/[platform]">,
) {
  const session = await getSession();
  const { platform } = await ctx.params;
  const meta = getPlatform(platform);
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";

  if (!meta || !meta.liveCapable) {
    return NextResponse.redirect(`${appUrl}/accounts?error=unsupported`);
  }

  // Enforce the plan's connected-account limit before connecting.
  const org = await db.organization.findUniqueOrThrow({
    where: { id: session.orgId },
  });
  const existing = await db.socialAccount.count({
    where: { orgId: session.orgId },
  });
  if (existing >= maxAccountsFor(org.plan)) {
    return NextResponse.redirect(`${appUrl}/accounts?error=plan_limit`);
  }

  if (isOAuthConfigured(platform as PlatformId)) {
    const state = randomBytes(16).toString("hex");
    const jar = await cookies();
    jar.set(`pp_oauth_state_${platform}`, state, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 600,
      path: "/",
    });
    return NextResponse.redirect(
      buildAuthorizeUrl(platform as PlatformId, state),
    );
  }

  // Demo connect (no provider credentials present).
  await db.socialAccount.upsert({
    where: {
      platform_externalId: {
        platform,
        externalId: `${platform}-demo-${session.orgId}`,
      },
    },
    update: { status: "connected", lastError: null },
    create: {
      orgId: session.orgId,
      platform,
      externalId: `${platform}-demo-${session.orgId}`,
      displayName: `${meta.name} (demo)`,
      accessToken: encrypt(`demo-${platform}-token`),
      scopes: "demo",
      status: "connected",
    },
  });

  return NextResponse.redirect(`${appUrl}/accounts?connected=${platform}`);
}
