import { db } from "@/lib/db";

// DEMO AUTH ONLY.
//
// This skeleton resolves "the current user" as the first seeded user/org so
// the app is runnable without an auth provider wired up. In production, replace
// this with real auth (Clerk, Auth0, NextAuth/Auth.js) and derive the orgId
// from the authenticated session. Every data query should be scoped by orgId.

export interface Session {
  userId: string;
  orgId: string;
  name: string;
  email: string;
  orgName: string;
  plan: string;
}

export async function getSession(): Promise<Session> {
  const user = await db.user.findFirst({
    include: { organization: true },
    orderBy: { createdAt: "asc" },
  });
  if (!user) {
    throw new Error(
      "No user found. Run `npm run db:seed` to create demo data.",
    );
  }
  return {
    userId: user.id,
    orgId: user.orgId,
    name: user.name,
    email: user.email,
    orgName: user.organization.name,
    plan: user.organization.plan,
  };
}
