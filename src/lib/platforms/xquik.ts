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

interface XquikPendingTweetResponse {
  writeActionId: string;
}

function getConfig(): XquikConfig | null {
  const apiKey = process.env.XQUIK_API_KEY?.trim();
  const account = process.env.XQUIK_ACCOUNT?.trim();
  if (!apiKey || !account) return null;

  return {
    account,
    apiKey,
    baseUrl: (process.env.XQUIK_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(
      /\/+$/,
      "",
    ),
  };
}

function authHeaders(apiKey: string): Record<string, string> {
  return { "x-api-key": apiKey };
}

function isCreatedTweet(value: unknown): value is XquikCreateTweetResponse {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.success === true &&
    typeof candidate.tweetId === "string" &&
    candidate.tweetId.length > 0
  );
}

function isPendingTweet(value: unknown): value is XquikPendingTweetResponse {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.writeActionId === "string" &&
    candidate.writeActionId.length > 0
  );
}

async function parseCreatedTweet(
  response: Response,
): Promise<XquikCreateTweetResponse> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new NonRetryablePublishError(
      "Xquik confirmed the request but returned unreadable JSON. Check recent Xquik write actions before retrying.",
    );
  }
  if (!isCreatedTweet(payload)) {
    throw new NonRetryablePublishError(
      "Xquik returned an invalid create-tweet response.",
    );
  }
  return payload;
}

async function pendingWriteAction(response: Response): Promise<string | null> {
  const payload: unknown = await response.json().catch(() => null);
  return isPendingTweet(payload) ? payload.writeActionId : null;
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
      const writeActionId = await pendingWriteAction(response);
      const actionReference = writeActionId
        ? ` Write action: ${writeActionId}.`
        : "";
      throw new NonRetryablePublishError(
        `X publish confirmation is pending.${actionReference} Check the Xquik write action before retrying.`,
      );
    }
    if (!response.ok) {
      throw new Error(`X publish via Xquik failed (${response.status}).`);
    }

    const payload = await parseCreatedTweet(response);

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
