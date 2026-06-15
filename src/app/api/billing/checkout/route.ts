import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOptionalSession } from "@/lib/session";
import { getPlan, getStripe, isStripeConfigured } from "@/lib/billing";

// POST /api/billing/checkout — start an upgrade.
// Returns { url } for the client to redirect to (Stripe Checkout, or — in demo
// mode — straight back to Settings with the plan already applied).
export async function POST(request: Request) {
  const session = await getOptionalSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { plan } = await request.json();
  const planDef = getPlan(plan);
  if (planDef.id === "free") {
    return NextResponse.json({ error: "Invalid plan." }, { status: 400 });
  }

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";

  // Demo mode: no Stripe keys → apply the plan directly.
  if (!isStripeConfigured() || !planDef.stripePriceId) {
    await db.organization.update({
      where: { id: session.orgId },
      data: { plan: planDef.id, subscriptionStatus: "active" },
    });
    return NextResponse.json({ url: `/settings?upgraded=${planDef.id}&demo=1` });
  }

  const stripe = getStripe();
  const org = await db.organization.findUniqueOrThrow({
    where: { id: session.orgId },
  });

  let customerId = org.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: session.email,
      name: org.name,
      metadata: { orgId: org.id },
    });
    customerId = customer.id;
    await db.organization.update({
      where: { id: org.id },
      data: { stripeCustomerId: customerId },
    });
  }

  const checkout = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price: planDef.stripePriceId, quantity: 1 }],
    success_url: `${appUrl}/settings?upgraded=${planDef.id}`,
    cancel_url: `${appUrl}/settings?canceled=1`,
    metadata: { orgId: org.id, plan: planDef.id },
    subscription_data: { metadata: { orgId: org.id, plan: planDef.id } },
  });

  return NextResponse.json({ url: checkout.url });
}
