"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import {
  createAuthToken,
  createSession,
  consumeAuthToken,
  hashPassword,
  verifyPassword,
} from "@/lib/auth";
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "@/lib/email";

export interface AuthState {
  error?: string;
  ok?: string;
}

const HOUR = 3_600_000;

function str(form: FormData, key: string): string {
  return (form.get(key) ?? "").toString().trim();
}

export async function login(
  _prev: AuthState,
  form: FormData,
): Promise<AuthState> {
  const email = str(form, "email").toLowerCase();
  const password = str(form, "password");

  if (!email || !password) {
    return { error: "Enter your email and password." };
  }

  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "Invalid email or password." };
  }

  await createSession(user.id);
  redirect("/dashboard");
}

export async function signup(
  _prev: AuthState,
  form: FormData,
): Promise<AuthState> {
  const name = str(form, "name");
  const orgName = str(form, "orgName");
  const email = str(form, "email").toLowerCase();
  const password = str(form, "password");

  if (!name || !orgName || !email || !password) {
    return { error: "All fields are required." };
  }
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { error: "Enter a valid email address." };
  }

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return { error: "An account with that email already exists." };
  }

  const org = await db.organization.create({
    data: { name: orgName, plan: "free" },
  });
  const user = await db.user.create({
    data: {
      orgId: org.id,
      email,
      name,
      passwordHash: await hashPassword(password),
      role: "owner",
    },
  });

  // Fire off a verification email (non-blocking for the signup flow).
  try {
    const token = await createAuthToken(user.id, "verify", 24 * HOUR);
    await sendVerificationEmail(user.email, token);
  } catch (err) {
    console.error("verification email failed:", err);
  }

  await createSession(user.id);
  redirect("/dashboard");
}

// Request a password reset link. Always reports success (don't leak which
// emails are registered).
export async function requestReset(
  _prev: AuthState,
  form: FormData,
): Promise<AuthState> {
  const email = str(form, "email").toLowerCase();
  if (!email) return { error: "Enter your email." };

  const user = await db.user.findUnique({ where: { email } });
  if (user) {
    try {
      const token = await createAuthToken(user.id, "reset", HOUR);
      await sendPasswordResetEmail(user.email, token);
    } catch (err) {
      console.error("reset email failed:", err);
    }
  }
  return { ok: "If that email is registered, a reset link is on its way." };
}

export async function resetPassword(
  _prev: AuthState,
  form: FormData,
): Promise<AuthState> {
  const token = str(form, "token");
  const password = str(form, "password");
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }
  const userId = await consumeAuthToken(token, "reset");
  if (!userId) {
    return { error: "This reset link is invalid or has expired." };
  }
  await db.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(password) },
  });
  // Invalidate existing sessions after a password change.
  await db.session.deleteMany({ where: { userId } });
  await createSession(userId);
  redirect("/dashboard");
}

export async function logout(): Promise<void> {
  const { destroySession } = await import("@/lib/auth");
  await destroySession();
  redirect("/login");
}
