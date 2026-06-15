import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export interface Session {
  userId: string;
  orgId: string;
  name: string;
  email: string;
  role: string;
  orgName: string;
  plan: string;
  emailVerified: boolean;
}

function toSession(
  user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>,
): Session {
  return {
    userId: user.id,
    orgId: user.orgId,
    name: user.name,
    email: user.email,
    role: user.role,
    orgName: user.organization.name,
    plan: user.organization.plan,
    emailVerified: !!user.emailVerifiedAt,
  };
}

/** For server components: returns the session or redirects to /login. */
export async function getSession(): Promise<Session> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return toSession(user);
}

/** For route handlers: returns the session or null (caller returns 401). */
export async function getOptionalSession(): Promise<Session | null> {
  const user = await getCurrentUser();
  return user ? toSession(user) : null;
}
