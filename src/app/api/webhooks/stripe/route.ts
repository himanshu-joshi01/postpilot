import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { db } from "@/lib/db";
import { getPlan, getStripe, isStripeConfigured } from "@/lib/billing";

// POST /api/webhooks/stripe — sync subscription state into the DB.
//
// Stripe is the source of truth for billing. We verify the signature against
// the raw body, then update the org's plan/status on the relevant events.
// Configure the endpoint URL + signing secret in the Stripe dashboard (or
// `stripe listen --forward-to localhost:3000/api/webhooks/stripe` in dev).
export async function POST(request: Request) {
  if (!isStripeConfigured() || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }

  const sig = request.headers.get("stripe-signature");
  const raw = await request.text();

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      raw,
      sig ?? "",
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (err) {
    console.error("Stripe signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object as Stripe.Checkout.Session;
      const orgId = s.metadata?.orgId;
      const plan = s.metadata?.plan;
      if (orgId && plan) {
        await db.organization.update({
          where: { id: orgId },
          data: {
            plan: getPlan(plan).id,
            stripeSubscriptionId:
              typeof s.subscription === "string" ? s.subscription : undefined,
            subscriptionStatus: "active",
          },
        });
      }
      break;
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const orgId = sub.metadata?.orgId;
      const canceled = event.type === "customer.subscription.deleted";
      const where = orgId
        ? { id: orgId }
        : { stripeCustomerId: String(sub.customer) };
      await db.organization
        .update({
          where,
          data: {
            plan: canceled ? "free" : getPlan(sub.metadata?.plan ?? "").id,
            subscriptionStatus: canceled ? "canceled" : sub.status,
            currentPeriodEnd: new Date(
              (sub as unknown as { current_period_end: number })
                .current_period_end * 1000,
            ),
          },
        })
        .catch((e) => console.error("subscription sync failed:", e));
      break;
    }
  }

  return NextResponse.json({ received: true });
}
