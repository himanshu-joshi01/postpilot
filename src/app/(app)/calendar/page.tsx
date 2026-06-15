import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { CalendarBoard } from "@/components/calendar/calendar-board";
import { getSession } from "@/lib/session";
import { getPosts } from "@/lib/queries";

export default async function CalendarPage() {
  const session = await getSession();
  const posts = await getPosts(session.orgId);

  const events = posts
    .filter((p) => p.scheduledAt)
    .map((p) => ({
      id: p.id,
      content: p.content,
      status: p.status,
      scheduledAt: p.scheduledAt!.toISOString(),
      platforms: [...new Set(p.targets.map((t) => t.platform))],
    }));

  return (
    <div>
      <PageHeader
        title="Calendar"
        subtitle="Your publishing schedule at a glance."
        action={
          <Button asChild>
            <Link href="/composer">
              <Plus size={16} /> Create post
            </Link>
          </Button>
        }
      />
      <CalendarBoard events={events} />
    </div>
  );
}
