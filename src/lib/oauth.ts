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

export interface RefreshResult {
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number; // seconds
}

/** Exchange a refresh token for a fresh access token. */
export async function refreshAccessToken(
  platform: PlatformId,
  refreshToken: string,
): Promise<RefreshResult> {
  switch (platform) {
    case "linkedin": {
      const res = await fetch(
        "https://www.linkedin.com/oauth/v2/accessToken",
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            grant_type: "refresh_token",
            refresh_token: refreshToken,
            client_id: process.env.LINKEDIN_CLIENT_ID!,
            client_secret: process.env.LINKEDIN_CLIENT_SECRET!,
          }),
        },
      );
      if (!res.ok) throw new Error(`LinkedIn refresh failed: ${await res.text()}`);
      const t = await res.json();
      return {
        accessToken: t.access_token,
        refreshToken: t.refresh_token,
        expiresIn: t.expires_in,
      };
    }
    case "instagram": {
      // Meta long-lived tokens are extended, not refresh-token based.
      const res = await fetch(
        "https://graph.facebook.com/v21.0/oauth/access_token" +
          `?grant_type=fb_exchange_token&client_id=${process.env.META_APP_ID}` +
          `&client_secret=${process.env.META_APP_SECRET}` +
          `&fb_exchange_token=${refreshToken}`,
      );
      if (!res.ok) throw new Error(`Meta refresh failed: ${await res.text()}`);
      const t = await res.json();
      return { accessToken: t.access_token, expiresIn: t.expires_in };
    }
    default:
      throw new Error(`Token refresh not implemented for ${platform}`);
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
  const GRAPH = "https://graph.facebook.com/v21.0";

  // 1. Exchange the auth code for a short-lived user access token.
  const tokenRes = await fetch(
    `${GRAPH}/oauth/access_token` +
      `?client_id=${process.env.META_APP_ID}` +
      `&client_secret=${process.env.META_APP_SECRET}` +
      `&redirect_uri=${encodeURIComponent(redirectUri("instagram"))}` +
      `&code=${code}`,
  );
  if (!tokenRes.ok) {
    throw new Error(`Meta token exchange failed: ${await tokenRes.text()}`);
  }
  const shortToken = (await tokenRes.json()).access_token as string;

  // 2. Upgrade it to a long-lived user token (~60 days). We keep this as the
  //    "refresh" token so the hourly refresh job can re-extend it.
  const llRes = await fetch(
    `${GRAPH}/oauth/access_token` +
      `?grant_type=fb_exchange_token&client_id=${process.env.META_APP_ID}` +
      `&client_secret=${process.env.META_APP_SECRET}` +
      `&fb_exchange_token=${shortToken}`,
  );
  if (!llRes.ok) {
    throw new Error(`Meta long-lived exchange failed: ${await llRes.text()}`);
  }
  const longLived = await llRes.json();
  const userToken = longLived.access_token as string;

  // 3. Find a Page the user manages that has a connected IG Business account.
  //    Publishing happens with the Page access token, against the IG account id.
  const fields = encodeURIComponent(
    "name,access_token,instagram_business_account{id,username}",
  );
  const pagesRes = await fetch(
    `${GRAPH}/me/accounts?fields=${fields}&access_token=${userToken}`,
  );
  if (!pagesRes.ok) {
    throw new Error(`Meta /me/accounts failed: ${await pagesRes.text()}`);
  }
  const pages: Array<{
    name: string;
    access_token: string;
    instagram_business_account?: { id: string; username?: string };
  }> = (await pagesRes.json()).data ?? [];

  const page = pages.find((p) => p.instagram_business_account);
  if (!page || !page.instagram_business_account) {
    throw new Error(
      "No Instagram Business account found. Link an Instagram Business/Creator " +
        "account to a Facebook Page you manage, then reconnect.",
    );
  }

  const ig = page.instagram_business_account;
  return {
    // The IG business account id is what the publish adapter posts to.
    externalId: ig.id,
    displayName: ig.username ? `@${ig.username}` : page.name,
    // Page access token is used for IG publishing; it's long-lived as long as
    // the underlying user token is valid.
    accessToken: page.access_token,
    refreshToken: userToken,
    expiresIn: longLived.expires_in,
    scopes: "instagram_basic,instagram_content_publish,pages_show_list",
  };
}
