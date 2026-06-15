import { CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { BillingPlans } from "@/components/billing/billing-plans";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { PLAN_LIST, getPlan } from "@/lib/billing";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ upgraded?: string; demo?: string }>;
}) {
  const session = await getSession();
  const { upgraded, demo } = await searchParams;

  const [org, accountCount] = await Promise.all([
    db.organization.findUniqueOrThrow({ where: { id: session.orgId } }),
    db.socialAccount.count({ where: { orgId: session.orgId } }),
  ]);
  const plan = getPlan(org.plan);

  return (
    <div className="max-w-4xl">
      <PageHeader title="Settings" subtitle="Manage your workspace and plan." />

      {upgraded && (
        <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-green-200 bg-success-soft px-4 py-3 text-sm text-success">
          <CheckCircle2 size={18} />
          You&apos;re now on the{" "}
          <span className="font-semibold capitalize">{upgraded}</span> plan
          {demo ? " (demo mode — no charge)" : ""}.
        </div>
      )}

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Workspace</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field label="Workspace name" value={session.orgName} />
          <Field label="Owner" value={`${session.name} (${session.email})`} />
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted">Connected accounts</span>
            <span className="text-sm font-medium text-foreground">
              {accountCount} / {plan.maxAccounts}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted">Current plan</span>
            <Badge tone="primary">
              <span className="capitalize">{org.plan}</span>
            </Badge>
          </div>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Team members</CardTitle>
          <Button variant="secondary" size="sm">
            Invite member
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex items-center gap-3 px-5 py-4">
            <Avatar name={session.name} size={38} />
            <div className="flex-1">
              <p className="text-sm font-medium">{session.name}</p>
              <p className="text-xs text-muted">{session.email}</p>
            </div>
            <Badge tone="neutral">Owner</Badge>
          </div>
        </CardContent>
      </Card>

      <BillingPlans
        plans={PLAN_LIST.map((p) => ({
          id: p.id,
          name: p.name,
          price: p.price,
          features: p.features,
        }))}
        currentPlan={org.plan}
        status={org.subscriptionStatus}
        hasSubscription={!!org.stripeSubscriptionId || org.plan !== "free"}
      />
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-muted">{label}</span>
      <span className="text-sm font-medium text-foreground">{value}</span>
    </div>
  );
}
