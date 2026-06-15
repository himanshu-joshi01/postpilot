import { PageHeader } from "@/components/app/page-header";
import { Composer } from "@/components/composer/composer";
import { getSession } from "@/lib/session";
import { getAccounts } from "@/lib/queries";

export default async function ComposerPage() {
  const session = await getSession();
  const accounts = await getAccounts(session.orgId);

  return (
    <div>
      <PageHeader
        title="Composer"
        subtitle="Write once, tailor per network, and schedule across your channels."
      />
      <Composer
        accounts={accounts.map((a) => ({
          id: a.id,
          platform: a.platform,
          displayName: a.displayName,
          status: a.status,
        }))}
      />
    </div>
  );
}
