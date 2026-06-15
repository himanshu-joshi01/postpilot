import "server-only";
import Stripe from "stripe";

// Billing config: plan catalog, per-plan limits, and the Stripe client.
//
// Works in two modes:
//   • Stripe configured (STRIPE_SECRET_KEY set) → real Checkout + webhooks.
//   • Not configured → "demo mode": upgrades flip the org's plan directly so
//     the flow is testable without Stripe keys.

export type PlanId = "free" | "pro" | "agency";

export interface Plan {
  id: PlanId;
  name: string;
  /** Display price, e.g. "$29". */
  price: string;
  /** Max connected social accounts allowed on this plan. */
  maxAccounts: number;
  /** Stripe Price ID (from env). Empty for the free plan. */
  stripePriceId?: string;
  features: string[];
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    price: "$0",
    maxAccounts: 1,
    features: ["1 connected account", "10 posts / month", "Basic analytics"],
  },
  pro: {
    id: "pro",
    name: "Pro",
    price: "$29",
    maxAccounts: 5,
    stripePriceId: process.env.STRIPE_PRICE_PRO,
    features: [
      "5 connected accounts",
      "Unlimited posts",
      "Best-time scheduling",
      "AI draft assistant",
    ],
  },
  agency: {
    id: "agency",
    name: "Agency",
    price: "$99",
    maxAccounts: 25,
    stripePriceId: process.env.STRIPE_PRICE_AGENCY,
    features: [
      "25 connected accounts",
      "Team roles & approvals",
      "Multiple workspaces",
      "Priority support",
    ],
  },
};

export const PLAN_LIST = Object.values(PLANS);

export function getPlan(id: string): Plan {
  return PLANS[id as PlanId] ?? PLANS.free;
}

export function maxAccountsFor(plan: string): number {
  return getPlan(plan).maxAccounts;
}

export function isStripeConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY;
}

let stripe: Stripe | null = null;
export function getStripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }
  if (!stripe) {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripe;
}
