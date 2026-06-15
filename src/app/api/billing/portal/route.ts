import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOptionalSession } from "@/lib/session";
import { getStripe, isStripeConfigured } from "@/lib/billing";

// POST /api/billing/portal — open the Stripe customer portal (manage/cancel).
export async function POST() {
  const session = await getOptionalSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";

  if (!isStripeConfigured()) {
    return NextResponse.json({ url: `/settings?portal=demo` });
  }

  const org = await db.organization.findUniqueOrThrow({
    where: { id: session.orgId },
  });
  if (!org.stripeCustomerId) {
    return NextResponse.json(
      { error: "No billing account yet. Upgrade first." },
      { status: 400 },
    );
  }

  const portal = await getStripe().billingPortal.sessions.create({
    customer: org.stripeCustomerId,
    return_url: `${appUrl}/settings`,
  });
  return NextResponse.json({ url: portal.url });
}
