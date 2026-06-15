import { db } from "@/lib/db";
import { decrypt, encrypt } from "@/lib/crypto";
import { isOAuthConfigured, refreshAccessToken } from "@/lib/oauth";
import { sendAccountExpiredEmail } from "@/lib/email";
import type { PlatformId } from "@/lib/platforms";

// Proactive OAuth token refresh. Connected-account tokens expire; if we let
// them lapse, scheduled posts fail at publish time. This job refreshes tokens
// before they expire and flags accounts that can't be refreshed so the UI can
// prompt the user to reconnect.

// Refresh when the token expires within this window.
const REFRESH_WINDOW_MS = 24 * 60 * 60 * 1000; // 24h

export async function refreshDueTokens(now: Date = new Date()): Promise<{
  checked: number;
  refreshed: number;
  expired: number;
}> {
  const threshold = new Date(now.getTime() + REFRESH_WINDOW_MS);
  const due = await db.socialAccount.findMany({
    where: {
      status: "connected",
      tokenExpiresAt: { not: null, lte: threshold },
    },
  });

  let refreshed = 0;
  let expired = 0;
  for (const account of due) {
    const ok = await refreshAccount(account.id, now);
    if (ok) refreshed++;
    else expired++;
  }
  return { checked: due.length, refreshed, expired };
}

export async function refreshAccount(
  accountId: string,
  now: Date = new Date(),
): Promise<boolean> {
  const account = await db.socialAccount.findUnique({
    where: { id: accountId },
  });
  if (!account) return false;
  const platform = account.platform as PlatformId;

  try {
    // Dry-run: no provider credentials → simulate a successful refresh so the
    // pipeline is exercisable locally.
    if (!isOAuthConfigured(platform)) {
      await db.socialAccount.update({
        where: { id: accountId },
        data: {
          tokenExpiresAt: new Date(now.getTime() + 60 * 86_400_000),
          status: "connected",
          lastError: null,
        },
      });
      return true;
    }

    if (!account.refreshToken) {
      throw new Error("No refresh token; reconnection required.");
    }

    const result = await refreshAccessToken(
      platform,
      decrypt(account.refreshToken),
    );
    await db.socialAccount.update({
      where: { id: accountId },
      data: {
        accessToken: encrypt(result.accessToken),
        refreshToken: result.refreshToken
          ? encrypt(result.refreshToken)
          : account.refreshToken,
        tokenExpiresAt: result.expiresIn
          ? new Date(now.getTime() + result.expiresIn * 1000)
          : null,
        status: "connected",
        lastError: null,
      },
    });
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const wasConnected = account.status === "connected";
    await db.socialAccount.update({
      where: { id: accountId },
      data: { status: "expired", lastError: message.slice(0, 300) },
    });

    // Notify the org owner once, on the transition into the expired state.
    if (wasConnected) {
      const owner = await db.user.findFirst({
        where: { orgId: account.orgId },
        orderBy: { createdAt: "asc" },
      });
      if (owner) {
        await sendAccountExpiredEmail(owner.email, account.displayName).catch(
          (e) => console.error("expiry email failed:", e),
        );
      }
    }
    return false;
  }
}
