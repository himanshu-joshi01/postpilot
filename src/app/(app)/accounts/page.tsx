import Link from "next/link";
import { AlertTriangle, Plus, RefreshCw, Trash2, Check } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { PlatformIcon } from "@/components/ui/platform-icon";
import { DisconnectButton } from "@/components/accounts/disconnect-button";
import { getSession } from "@/lib/session";
import { getAccounts } from "@/lib/queries";
import { PLATFORM_LIST } from "@/lib/platforms";
import { db } from "@/lib/db";
import { getPlan } from "@/lib/billing";

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; connected?: string }>;
}) {
  const session = await getSession();
  const { error } = await searchParams;
  const accounts = await getAccounts(session.orgId);
  const connectedPlatforms = new Set(accounts.map((a) => a.platform));

  const org = await db.organization.findUniqueOrThrow({
    where: { id: session.orgId },
  });
  const plan = getPlan(org.plan);
  const atLimit = accounts.length >= plan.maxAccounts;

  return (
    <div>
      <PageHeader
        title="Accounts"
        subtitle="Connect the social profiles PostPilot can publish to."
      />

      {error === "plan_limit" && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-warning-soft px-4 py-3 text-sm text-warning">
          <span className="flex items-center gap-2">
            <AlertTriangle size={16} />
            You&apos;ve reached the {plan.maxAccounts}-account limit on the{" "}
            <span className="font-semibold capitalize">{org.plan}</span> plan.
          </span>
          <Button asChild size="sm">
            <Link href="/settings">Upgrade</Link>
          </Button>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Connected accounts</CardTitle>
          <span className="text-sm text-muted">
            {accounts.length} / {plan.maxAccounts} connected
          </span>
        </CardHeader>
        <CardContent className="p-0">
          {accounts.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">
              No accounts connected yet. Add one below.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {accounts.map((a) => (
                <li key={a.id} className="flex items-center gap-4 px-5 py-4">
                  <PlatformIcon platform={a.platform} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">
                      {a.displayName}
                    </p>
                    {a.lastError ? (
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-danger">
                        <AlertTriangle size={12} /> {a.lastError}
                      </p>
                    ) : (
                      <p className="text-xs text-muted">
                        Connected · scopes: {a.scopes ?? "—"}
                      </p>
                    )}
                  </div>
                  <StatusBadge status={a.status} />
                  {a.status !== "connected" && (
                    <Button asChild variant="secondary" size="sm">
                      <Link href={`/api/oauth/${a.platform}`}>
                        <RefreshCw size={14} /> Reconnect
                      </Link>
                    </Button>
                  )}
                  <DisconnectButton id={a.id} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <h2 className="mb-3 mt-8 text-sm font-semibold text-muted">
        Available integrations
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PLATFORM_LIST.map((p) => {
          const connected = connectedPlatforms.has(p.id);
          return (
            <Card key={p.id} className="p-5">
              <div className="flex items-start gap-3">
                <PlatformIcon platform={p.id} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-foreground">{p.name}</p>
                    {!p.liveCapable && (
                      <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-muted">
                        Coming soon
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {p.accessNote}
                  </p>
                </div>
              </div>
              <div className="mt-4">
                {connected ? (
                  <Button variant="secondary" size="sm" disabled className="w-full">
                    <Check size={14} /> Connected
                  </Button>
                ) : (
                  <Button
                    asChild={p.liveCapable && !atLimit}
                    size="sm"
                    variant={p.liveCapable ? "primary" : "secondary"}
                    disabled={!p.liveCapable || atLimit}
                    className="w-full"
                  >
                    {p.liveCapable && !atLimit ? (
                      <Link href={`/api/oauth/${p.id}`}>
                        <Plus size={14} /> Connect
                      </Link>
                    ) : (
                      <span>{atLimit ? "Plan limit reached" : "Not yet available"}</span>
                    )}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
