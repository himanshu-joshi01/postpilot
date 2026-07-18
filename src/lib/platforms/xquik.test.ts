import assert from "node:assert/strict";
import test from "node:test";

import { NonRetryablePublishError } from "./adapter";
import { xquikAdapter } from "./xquik";

const input = {
  text: "Scheduled update",
  mediaUrls: ["https://example.com/image.png"],
  externalId: "unused",
  accessToken: "unused",
};

test("Xquik adapter", async (t) => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.XQUIK_API_KEY;
  const originalAccount = process.env.XQUIK_ACCOUNT;

  t.after(() => {
    globalThis.fetch = originalFetch;
    restoreEnv("XQUIK_API_KEY", originalApiKey);
    restoreEnv("XQUIK_ACCOUNT", originalAccount);
  });

  await t.test("uses dry-run mode without complete configuration", async () => {
    delete process.env.XQUIK_API_KEY;
    delete process.env.XQUIK_ACCOUNT;
    const result = await xquikAdapter.publish(input);
    assert.equal(result.externalPostId, "x-dryrun-16");
  });

  await t.test("publishes with the documented Xquik contract", async () => {
    process.env.XQUIK_API_KEY = "xq_test";
    process.env.XQUIK_ACCOUNT = "@postpilot";

    let capturedUrl = "";
    let capturedInit: RequestInit | undefined;
    globalThis.fetch = async (url, init) => {
      capturedUrl = String(url);
      capturedInit = init;
      return new Response(JSON.stringify({ success: true, tweetId: "123" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const result = await xquikAdapter.publish(input);
    const headers = capturedInit?.headers as Record<string, string>;
    const body = JSON.parse(String(capturedInit?.body)) as Record<
      string,
      unknown
    >;

    assert.equal(capturedUrl, "https://xquik.com/api/v1/x/tweets");
    assert.equal(capturedInit?.method, "POST");
    assert.equal(headers["x-api-key"], "xq_test");
    assert.deepEqual(body, {
      account: "@postpilot",
      text: "Scheduled update",
      media: ["https://example.com/image.png"],
    });
    assert.deepEqual(result, {
      externalPostId: "123",
      permalink: "https://x.com/i/web/status/123",
    });
  });

  await t.test("does not retry an unconfirmed write", async () => {
    process.env.XQUIK_API_KEY = "xq_test";
    process.env.XQUIK_ACCOUNT = "@postpilot";
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ writeActionId: "write-123" }), {
        status: 202,
        headers: { "Content-Type": "application/json" },
      });

    await assert.rejects(
      xquikAdapter.publish(input),
      (error: unknown) =>
        error instanceof NonRetryablePublishError &&
        error.message.includes("write-123"),
    );
  });

  await t.test("does not retry a successful write with invalid JSON", async () => {
    process.env.XQUIK_API_KEY = "legacy-key";
    process.env.XQUIK_ACCOUNT = "@postpilot";
    globalThis.fetch = async (_url, init) => {
      const headers = init?.headers as Record<string, string>;
      assert.equal(headers["x-api-key"], "legacy-key");
      assert.equal(headers.Authorization, undefined);
      return new Response("not-json", { status: 200 });
    };

    await assert.rejects(
      xquikAdapter.publish(input),
      NonRetryablePublishError,
    );
  });

  await t.test("rejects more than 4 media items before sending", async () => {
    process.env.XQUIK_API_KEY = "xq_test";
    process.env.XQUIK_ACCOUNT = "@postpilot";
    globalThis.fetch = async () => {
      throw new Error("fetch should not run");
    };

    await assert.rejects(
      xquikAdapter.publish({
        ...input,
        mediaUrls: Array.from({ length: 5 }, (_, index) =>
          `https://example.com/${index}.png`,
        ),
      }),
      NonRetryablePublishError,
    );
  });
});

function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
