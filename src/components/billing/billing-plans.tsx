"use client";

import { useState } from "react";
import { Check, Loader2, ExternalLink } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface PlanView {
  id: string;
  name: string;
  price: string;
  features: string[];
}

const RANK: Record<string, number> = { free: 0, pro: 1, agency: 2 };

export function BillingPlans({
  plans,
  currentPlan,
  status,
  hasSubscription,
}: {
  plans: PlanView[];
  currentPlan: string;
  status?: string | null;
  hasSubscription: boolean;
}) {
  const [busy, setBusy] = useState<string | null>(null);

  async function checkout(plan: string) {
    setBusy(plan);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Checkout failed");
      window.location.assign(data.url);
    } catch (e) {
      alert(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  }

  async function manage() {
    setBusy("portal");
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not open portal");
      window.location.assign(data.url);
    } catch (e) {
      alert(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-muted">Plans</h2>
        {hasSubscription && (
          <Button variant="secondary" size="sm" onClick={manage} disabled={!!busy}>
            {busy === "portal" ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <ExternalLink size={14} />
            )}
            Manage billing
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {plans.map((plan) => {
          const current = plan.id === currentPlan;
          const isUpgrade = RANK[plan.id] > RANK[currentPlan];
          return (
            <Card
              key={plan.id}
              className={cn("p-5", current && "ring-2 ring-primary")}
            >
              <div className="flex items-center justify-between">
                <p className="font-semibold text-foreground">{plan.name}</p>
                {current && (
                  <Badge tone="primary">
                    <span className="capitalize">{status ?? "Current"}</span>
                  </Badge>
                )}
              </div>
              <p className="mt-2 text-2xl font-semibold">
                {plan.price}
                <span className="text-sm font-normal text-muted">/mo</span>
              </p>
              <ul className="mt-4 space-y-2">
                {plan.features.map((f) => (
                  <li
                    key={f}
                    className="flex items-start gap-2 text-sm text-muted"
                  >
                    <Check size={15} className="mt-0.5 shrink-0 text-success" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                variant={current ? "secondary" : isUpgrade ? "primary" : "outline"}
                size="sm"
                disabled={current || plan.id === "free" || !!busy}
                onClick={() => checkout(plan.id)}
                className="mt-5 w-full"
              >
                {busy === plan.id && (
                  <Loader2 size={14} className="animate-spin" />
                )}
                {current
                  ? "Current plan"
                  : plan.id === "free"
                    ? "Free"
                    : isUpgrade
                      ? `Upgrade to ${plan.name}`
                      : `Switch to ${plan.name}`}
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
