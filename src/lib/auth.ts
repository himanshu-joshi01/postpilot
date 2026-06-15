import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

// Hand-rolled email/password auth with server-side sessions.
//
// The opaque session token lives in an httpOnly cookie; only its SHA-256 hash
// is stored in the DB, so a database leak can't be replayed as a live session.
// For SSO / social login later, this is the layer to swap for Auth.js.

const COOKIE = "pp_session";
const SESSION_TTL_DAYS = 30;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/** Create a session row + set the cookie. Call from a route/server action. */
export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000);

  await db.session.create({
    data: { userId, tokenHash: hashToken(token), expiresAt },
  });

  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

/** Resolve the signed-in user from the session cookie, or null. */
export async function getCurrentUser() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { include: { organization: true } } },
  });
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  return session.user;
}

// Single-use tokens for email verification ("verify") and password reset
// ("reset"). The raw token is emailed; only its hash is persisted.
export async function createAuthToken(
  userId: string,
  type: "verify" | "reset",
  ttlMs: number,
): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await db.authToken.create({
    data: {
      userId,
      type,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + ttlMs),
    },
  });
  return token;
}

/** Validate and consume a token. Returns the userId, or null if invalid. */
export async function consumeAuthToken(
  token: string,
  type: "verify" | "reset",
): Promise<string | null> {
  const row = await db.authToken.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!row || row.type !== type) return null;
  if (row.expiresAt < new Date()) {
    await db.authToken.delete({ where: { id: row.id } }).catch(() => {});
    return null;
  }
  await db.authToken.delete({ where: { id: row.id } }).catch(() => {});
  return row.userId;
}

/** Destroy the current session (logout). */
export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    await db.session
      .deleteMany({ where: { tokenHash: hashToken(token) } })
      .catch(() => {});
  }
  jar.delete(COOKIE);
}
