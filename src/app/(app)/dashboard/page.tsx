import Link from "next/link";
import { format, formatDistanceToNow } from "date-fns";
import {
  CalendarClock,
  Send,
  Share2,
  Eye,
  Heart,
  MessageCircle,
  Repeat2,
  ArrowRight,
  Plus,
  MailWarning,
  CheckCircle2,
} from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { PlatformIcon } from "@/components/ui/platform-icon";
import { getSession } from "@/lib/session";
import {
  getDashboardStats,
  getRecentPublished,
  getUpcoming,
} from "@/lib/queries";
import { compact } from "@/lib/format";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ verify?: string }>;
}) {
  const session = await getSession();
  const { verify } = await searchParams;
  const [stats, upcoming, recent] = await Promise.all([
    getDashboardStats(session.orgId),
    getUpcoming(session.orgId, 5),
    getRecentPublished(session.orgId, 4),
  ]);

  return (
    <div>
      {verify === "success" && (
        <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-green-200 bg-success-soft px-4 py-3 text-sm text-success">
          <CheckCircle2 size={18} /> Your email is verified. Thanks!
        </div>
      )}
      {!session.emailVerified && verify !== "success" && (
        <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-warning-soft px-4 py-3 text-sm text-warning">
          <MailWarning size={18} />
          Please verify your email address — check your inbox for the
          confirmation link.
        </div>
      )}
      <PageHeader
        title={`Welcome back, ${session.name.split(" ")[0]}`}
        subtitle="Here's what's happening across your channels."
        action={
          <Button asChild>
            <Link href="/composer">
              <Plus size={16} /> Create post
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Scheduled posts"
          value={String(stats.scheduled)}
          icon={CalendarClock}
          tint="#0ea5e9"
          delta={{ value: "12%", up: true }}
        />
        <StatCard
          label="Published (all time)"
          value={String(stats.published)}
          icon={Send}
          tint="#16a34a"
          delta={{ value: "8%", up: true }}
        />
        <StatCard
          label="Total impressions"
          value={compact(stats.engagement.impressions)}
          icon={Eye}
          tint="#4f46e5"
          delta={{ value: "23%", up: true }}
        />
        <StatCard
          label="Connected accounts"
          value={String(stats.accounts)}
          icon={Share2}
          tint="#db2777"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Upcoming queue */}
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Upcoming queue</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/calendar">
                View calendar <ArrowRight size={14} />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {upcoming.length === 0 ? (
              <EmptyQueue />
            ) : (
              <ul className="divide-y divide-border">
                {upcoming.map((post) => (
                  <li
                    key={post.id}
                    className="flex items-start gap-4 px-5 py-4 transition-colors hover:bg-surface-muted/50"
                  >
                    <div className="flex -space-x-2">
                      {post.targets.map((t) => (
                        <PlatformIcon
                          key={t.id}
                          platform={t.platform}
                          size={30}
                          className="ring-2 ring-surface"
                        />
                      ))}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm text-foreground">
                        {post.content}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {post.scheduledAt &&
                          `${format(post.scheduledAt, "EEE, MMM d 'at' h:mm a")} · in ${formatDistanceToNow(post.scheduledAt)}`}
                      </p>
                    </div>
                    <StatusBadge status={post.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Engagement snapshot */}
        <Card>
          <CardHeader>
            <CardTitle>Engagement snapshot</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <EngagementRow
              icon={<Eye size={16} />}
              label="Impressions"
              value={compact(stats.engagement.impressions)}
            />
            <EngagementRow
              icon={<Heart size={16} />}
              label="Likes"
              value={compact(stats.engagement.likes)}
            />
            <EngagementRow
              icon={<MessageCircle size={16} />}
              label="Comments"
              value={compact(stats.engagement.comments)}
            />
            <EngagementRow
              icon={<Repeat2 size={16} />}
              label="Shares"
              value={compact(stats.engagement.shares)}
            />
            <div className="rounded-lg bg-primary-soft p-3 text-sm text-primary">
              Your engagement rate is{" "}
              <span className="font-semibold">4.2%</span> — above the 2.1%
              industry average.
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent performance */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Recently published</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link href="/analytics">
              See analytics <ArrowRight size={14} />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y divide-border">
            {recent.map((post) => {
              const t = post.targets[0];
              return (
                <li key={post.id} className="flex items-center gap-4 px-5 py-4">
                  {t && <PlatformIcon platform={t.platform} size={32} />}
                  <p className="min-w-0 flex-1 truncate text-sm text-foreground">
                    {post.content}
                  </p>
                  <div className="hidden items-center gap-5 text-xs text-muted sm:flex">
                    <Metric icon={<Eye size={14} />} v={compact(t?.impressions ?? 0)} />
                    <Metric icon={<Heart size={14} />} v={compact(t?.likes ?? 0)} />
                    <Metric
                      icon={<MessageCircle size={14} />}
                      v={compact(t?.comments ?? 0)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function EngagementRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="flex items-center gap-2 text-sm text-muted">
        <span className="text-subtle">{icon}</span>
        {label}
      </span>
      <span className="text-sm font-semibold text-foreground">{value}</span>
    </div>
  );
}

function Metric({ icon, v }: { icon: React.ReactNode; v: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      {icon}
      {v}
    </span>
  );
}

function EmptyQueue() {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <CalendarClock size={28} className="text-subtle" />
      <p className="mt-3 text-sm font-medium text-foreground">
        Nothing scheduled
      </p>
      <p className="mt-1 text-sm text-muted">
        Create your first post to start filling the queue.
      </p>
    </div>
  );
}
