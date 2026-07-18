import assert from "node:assert/strict";
import test from "node:test";

import { authorizeCronRequest } from "./cron-auth";

test("cron authorization fails closed without a configured secret", () => {
  assert.deepEqual(authorizeCronRequest(undefined, null), {
    authorized: false,
    error: "Cron publishing is not configured.",
    status: 503,
  });
});

test("cron authorization rejects a missing or incorrect credential", () => {
  assert.equal(authorizeCronRequest("secret", null).authorized, false);
  assert.equal(
    authorizeCronRequest("secret", "Bearer incorrect").authorized,
    false,
  );
});

test("cron authorization accepts the exact bearer credential", () => {
  assert.deepEqual(authorizeCronRequest("secret", "Bearer secret"), {
    authorized: true,
  });
});
