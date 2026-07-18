export type CronAuthorization =
  | { authorized: true }
  | { authorized: false; error: string; status: 401 | 503 };

export function authorizeCronRequest(
  secret: string | undefined,
  authorization: string | null,
): CronAuthorization {
  if (!secret) {
    return {
      authorized: false,
      error: "Cron publishing is not configured.",
      status: 503,
    };
  }
  if (authorization !== `Bearer ${secret}`) {
    return { authorized: false, error: "Unauthorized", status: 401 };
  }
  return { authorized: true };
}
