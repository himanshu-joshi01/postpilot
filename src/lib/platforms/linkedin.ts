import type { PlatformAdapter, PublishInput, PublishResult } from "./adapter";

// LinkedIn UGC post (text share). Real publishing requires an approved
// LinkedIn app with the appropriate products enabled. When credentials are
// absent we run in "dry-run" mode so the full pipeline is exercisable locally.

const isConfigured = () =>
  !!process.env.LINKEDIN_CLIENT_ID && !!process.env.LINKEDIN_CLIENT_SECRET;

export const linkedinAdapter: PlatformAdapter = {
  id: "linkedin",

  async publish(input: PublishInput): Promise<PublishResult> {
    if (!isConfigured()) {
      return dryRun(input);
    }

    const author = `urn:li:person:${input.externalId}`;
    const body = {
      author,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text: input.text },
          shareMediaCategory: "NONE",
        },
      },
      visibility: {
        "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
      },
    };

    const res = await fetch("https://api.linkedin.com/v2/ugcPosts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(
        `LinkedIn publish failed (${res.status}): ${await res.text()}`,
      );
    }

    const id = res.headers.get("x-restli-id") ?? (await res.json()).id;
    return {
      externalPostId: id,
      permalink: `https://www.linkedin.com/feed/update/${id}`,
    };
  },
};

linkedinAdapter.fetchMetrics = async (externalPostId, _externalId, accessToken) => {
  // socialActions exposes like/comment counts for a share URN.
  const res = await fetch(
    `https://api.linkedin.com/v2/socialActions/${encodeURIComponent(externalPostId)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!res.ok) {
    throw new Error(`LinkedIn metrics failed (${res.status})`);
  }
  const data = await res.json();
  return {
    likes: data.likesSummary?.totalLikes ?? 0,
    comments: data.commentsSummary?.totalComments ?? 0,
    shares: 0,
    impressions: 0, // requires the organizational analytics endpoint
  };
};

function dryRun(input: PublishInput): PublishResult {
  const id = `urn:li:share:dryrun-${input.externalId}-${input.text.length}`;
  console.log(`[linkedin:dry-run] would publish ${input.text.length} chars`);
  return { externalPostId: id, permalink: `https://www.linkedin.com/feed/` };
}
