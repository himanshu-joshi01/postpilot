import type { PlatformId } from "@/lib/platforms";

// OAuth authorization-URL builders and token exchange.
//
// These follow each provider's real OAuth 2.0 flow. They are only invoked
// when client credentials are configured; the Accounts UI also offers a
// "connect demo account" path so the rest of the product is usable without
// completing platform app review.

function appUrl(): string {
  return process.env.APP_URL ?? "http://localhost:3000";
}

export function redirectUri(platform: PlatformId): string {
  return `${appUrl()}/api/oauth/${platform}/callback`;
}

export function isOAuthConfigured(platform: PlatformId): boolean {
  switch (platform) {
    case "linkedin":
      return !!process.env.LINKEDIN_CLIENT_ID;
    case "instagram":
      return !!process.env.META_APP_ID;
    default:
      return false;
  }
}

export function buildAuthorizeUrl(platform: PlatformId, state: string): string {
  const redirect = encodeURIComponent(redirectUri(platform));
  switch (platform) {
    case "linkedin": {
      const scope = encodeURIComponent("openid profile w_member_social");
      return (
        "https://www.linkedin.com/oauth/v2/authorization" +
        `?response_type=code&client_id=${process.env.LINKEDIN_CLIENT_ID}` +
        `&redirect_uri=${redirect}&state=${state}&scope=${scope}`
      );
    }
    case "instagram": {
      // Instagram publishing is authorized via Facebook Login (Graph API).
      const scope = encodeURIComponent(
        "instagram_basic,instagram_content_publish,pages_show_list",
      );
      return (
        "https://www.facebook.com/v21.0/dialog/oauth" +
        `?response_type=code&client_id=${process.env.META_APP_ID}` +
        `&redirect_uri=${redirect}&state=${state}&scope=${scope}`
      );
    }
    default:
      throw new Error(`OAuth not implemented for ${platform}`);
  }
}

export interface TokenExchange {
  externalId: string;
  displayName: string;
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number; // seconds
  scopes?: string;
}

export async function exchangeCodeForToken(
  platform: PlatformId,
  code: string,
): Promise<TokenExchange> {
  switch (platform) {
    case "linkedin":
      return exchangeLinkedIn(code);
    case "instagram":
      return exchangeInstagram(code);
    default:
      throw new Error(`OAuth not implemented for ${platform}`);
  }
}

async function exchangeLinkedIn(code: string): Promise<TokenExchange> {
  const tokenRes = await fetch(
    "https://www.linkedin.com/oauth/v2/accessToken",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri("linkedin"),
        client_id: process.env.LINKEDIN_CLIENT_ID!,
        client_secret: process.env.LINKEDIN_CLIENT_SECRET!,
      }),
    },
  );
  if (!tokenRes.ok) {
    throw new Error(`LinkedIn token exchange failed: ${await tokenRes.text()}`);
  }
  const token = await tokenRes.json();

  // Fetch the member's profile (OpenID userinfo) to get id + name.
  const profileRes = await fetch("https://api.linkedin.com/v2/userinfo", {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  const profile = await profileRes.json();

  return {
    externalId: profile.sub,
    displayName: profile.name ?? "LinkedIn account",
    accessToken: token.access_token,
    refreshToken: token.refresh_token,
    expiresIn: token.expires_in,
    scopes: token.scope,
  };
}

async function exchangeInstagram(code: string): Promise<TokenExchange> {
  const tokenRes = await fetch(
    "https://graph.facebook.com/v21.0/oauth/access_token" +
      `?client_id=${process.env.META_APP_ID}` +
      `&client_secret=${process.env.META_APP_SECRET}` +
      `&redirect_uri=${encodeURIComponent(redirectUri("instagram"))}` +
      `&code=${code}`,
  );
  if (!tokenRes.ok) {
    throw new Error(`Meta token exchange failed: ${await tokenRes.text()}`);
  }
  const token = await tokenRes.json();

  // In a complete flow you would now call /me/accounts to find the Page, then
  // the Page's connected instagram_business_account. Simplified here.
  return {
    externalId: "ig-business-account-id",
    displayName: "Instagram Business",
    accessToken: token.access_token,
    expiresIn: token.expires_in,
  };
}
