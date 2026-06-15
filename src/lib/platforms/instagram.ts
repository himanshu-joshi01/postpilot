import type { PlatformAdapter, PublishInput, PublishResult } from "./adapter";

// Instagram publishing is a two-step Graph API flow:
//   1. Create a media container (with image_url + caption)
//   2. Publish that container
// Requires an IG Business/Creator account linked to a Facebook Page.
// Dry-run mode kicks in when Meta credentials are absent.

const GRAPH = "https://graph.facebook.com/v21.0";

const isConfigured = () =>
  !!process.env.META_APP_ID && !!process.env.META_APP_SECRET;

export const instagramAdapter: PlatformAdapter = {
  id: "instagram",

  async publish(input: PublishInput): Promise<PublishResult> {
    if (!isConfigured()) {
      return dryRun(input);
    }
    if (input.mediaUrls.length === 0) {
      throw new Error("Instagram requires at least one image or video.");
    }

    // Step 1: create container.
    const containerRes = await fetch(
      `${GRAPH}/${input.externalId}/media`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_url: input.mediaUrls[0],
          caption: input.text,
          access_token: input.accessToken,
        }),
      },
    );
    if (!containerRes.ok) {
      throw new Error(
        `Instagram container failed (${containerRes.status}): ${await containerRes.text()}`,
      );
    }
    const { id: creationId } = await containerRes.json();

    // Step 2: publish container.
    const publishRes = await fetch(
      `${GRAPH}/${input.externalId}/media_publish`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creation_id: creationId,
          access_token: input.accessToken,
        }),
      },
    );
    if (!publishRes.ok) {
      throw new Error(
        `Instagram publish failed (${publishRes.status}): ${await publishRes.text()}`,
      );
    }
    const { id } = await publishRes.json();
    return {
      externalPostId: id,
      permalink: `https://www.instagram.com/p/${id}`,
    };
  },
};

instagramAdapter.fetchMetrics = async (externalPostId, _externalId, accessToken) => {
  // like_count + comments_count from the media node; reach from insights.
  const res = await fetch(
    `${GRAPH}/${externalPostId}?fields=like_count,comments_count&access_token=${accessToken}`,
  );
  if (!res.ok) {
    throw new Error(`Instagram metrics failed (${res.status})`);
  }
  const data = await res.json();
  let impressions = 0;
  try {
    const insights = await fetch(
      `${GRAPH}/${externalPostId}/insights?metric=reach&access_token=${accessToken}`,
    );
    if (insights.ok) {
      const j = await insights.json();
      impressions = j.data?.[0]?.values?.[0]?.value ?? 0;
    }
  } catch {
    // insights are best-effort
  }
  return {
    likes: data.like_count ?? 0,
    comments: data.comments_count ?? 0,
    shares: 0,
    impressions,
  };
};

function dryRun(input: PublishInput): PublishResult {
  const id = `ig-dryrun-${input.externalId}-${input.text.length}`;
  console.log(`[instagram:dry-run] would publish with ${input.mediaUrls.length} media`);
  return { externalPostId: id, permalink: `https://www.instagram.com/` };
}
