import {
  NonRetryablePublishError,
  type PlatformAdapter,
  type PublishInput,
  type PublishResult,
} from "./adapter";

const DEFAULT_BASE_URL = "https://xquik.com";

interface XquikConfig {
  account: string;
  apiKey: string;
  baseUrl: string;
}

interface XquikCreateTweetResponse {
  success: true;
  tweetId: string;
}

function getConfig(): XquikConfig | null {
  const apiKey = process.env.XQUIK_API_KEY?.trim();
  const account = process.env.XQUIK_ACCOUNT?.trim();
  if (!apiKey || !account) return null;

  return {
    account,
    apiKey,
    baseUrl: (process.env.XQUIK_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(
      /\/$/,
      "",
    ),
  };
}

function authHeaders(apiKey: string): Record<string, string> {
  return apiKey.startsWith("xq_")
    ? { "x-api-key": apiKey }
    : { Authorization: `Bearer ${apiKey}` };
}

function isCreatedTweet(value: unknown): value is XquikCreateTweetResponse {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return candidate.success === true && typeof candidate.tweetId === "string";
}

export const xquikAdapter: PlatformAdapter = {
  id: "x",

  async publish(input: PublishInput): Promise<PublishResult> {
    const config = getConfig();
    if (!config) return dryRun(input);
    if (input.mediaUrls.length > 4) {
      throw new NonRetryablePublishError("X supports at most 4 media items.");
    }

    const response = await fetch(`${config.baseUrl}/api/v1/x/tweets`, {
      method: "POST",
      headers: {
        ...authHeaders(config.apiKey),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        account: config.account,
        text: input.text,
        ...(input.mediaUrls.length > 0 ? { media: input.mediaUrls } : {}),
      }),
    });

    if (response.status === 202) {
      throw new NonRetryablePublishError(
        "X publish confirmation is pending. Check the Xquik write action before retrying.",
      );
    }
    if (!response.ok) {
      throw new Error(`X publish via Xquik failed (${response.status}).`);
    }

    const payload: unknown = await response.json();
    if (!isCreatedTweet(payload)) {
      throw new NonRetryablePublishError(
        "Xquik returned an invalid create-tweet response.",
      );
    }

    return {
      externalPostId: payload.tweetId,
      permalink: `https://x.com/i/web/status/${payload.tweetId}`,
    };
  },
};

function dryRun(input: PublishInput): PublishResult {
  return {
    externalPostId: `x-dryrun-${input.text.length}`,
  };
}
