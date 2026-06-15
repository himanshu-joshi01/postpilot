import { Sidebar } from "@/components/app/sidebar";
import { Topbar } from "@/components/app/topbar";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { getPlan } from "@/lib/billing";

// Authenticated pages read live, per-org data — never serve a build-time
// snapshot. (Replace with per-request auth once a real provider is wired in.)
export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  const accountCount = await db.socialAccount.count({
    where: { orgId: session.orgId },
  });
  const plan = getPlan(session.plan);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        plan={plan.name}
        usedAccounts={accountCount}
        maxAccounts={plan.maxAccounts}
      />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-y-auto px-5 py-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
