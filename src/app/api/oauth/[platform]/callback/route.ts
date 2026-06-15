import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { encrypt } from "@/lib/crypto";
import { exchangeCodeForToken } from "@/lib/oauth";
import { type PlatformId } from "@/lib/platforms";

// GET /api/oauth/:platform/callback — handle the provider redirect.
export async function GET(
  request: Request,
  ctx: RouteContext<"/api/oauth/[platform]/callback">,
) {
  const session = await getSession();
  const { platform } = await ctx.params;
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";

  // The provider denied the request (e.g. unauthorized scope). Surface why.
  const providerError = url.searchParams.get("error");
  if (providerError) {
    const desc = url.searchParams.get("error_description") ?? "";
    console.error(`OAuth ${platform} denied: ${providerError} — ${desc}`);
    return NextResponse.redirect(
      `${appUrl}/accounts?error=${encodeURIComponent(providerError)}`,
    );
  }

  // CSRF check against the state we stored when starting the flow.
  const jar = await cookies();
  const expected = jar.get(`pp_oauth_state_${platform}`)?.value;
  if (!code || !state || state !== expected) {
    return NextResponse.redirect(`${appUrl}/accounts?error=oauth_state`);
  }
  jar.delete(`pp_oauth_state_${platform}`);

  try {
    const token = await exchangeCodeForToken(platform as PlatformId, code);
    const expiresAt = token.expiresIn
      ? new Date(Date.now() + token.expiresIn * 1000)
      : null;

    await db.socialAccount.upsert({
      where: {
        platform_externalId: { platform, externalId: token.externalId },
      },
      update: {
        accessToken: encrypt(token.accessToken),
        refreshToken: token.refreshToken
          ? encrypt(token.refreshToken)
          : null,
        tokenExpiresAt: expiresAt,
        scopes: token.scopes,
        status: "connected",
        lastError: null,
      },
      create: {
        orgId: session.orgId,
        platform,
        externalId: token.externalId,
        displayName: token.displayName,
        accessToken: encrypt(token.accessToken),
        refreshToken: token.refreshToken
          ? encrypt(token.refreshToken)
          : null,
        tokenExpiresAt: expiresAt,
        scopes: token.scopes,
        status: "connected",
      },
    });

    return NextResponse.redirect(`${appUrl}/accounts?connected=${platform}`);
  } catch (err) {
    console.error("OAuth callback failed:", err);
    return NextResponse.redirect(`${appUrl}/accounts?error=oauth_exchange`);
  }
}
