import { format } from "date-fns";
import { Eye, Heart, MessageCircle, Repeat2 } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PlatformChip } from "@/components/ui/badge";
import { PlatformIcon } from "@/components/ui/platform-icon";
import { getSession } from "@/lib/session";
import { getAnalytics } from "@/lib/queries";
import { getPlatform } from "@/lib/platforms";
import { compact, fullNumber } from "@/lib/format";

export default async function AnalyticsPage() {
  const session = await getSession();
  const { targets, byPlatform } = await getAnalytics(session.orgId);

  const totals = targets.reduce(
    (a, t) => ({
      impressions: a.impressions + t.impressions,
      likes: a.likes + t.likes,
      comments: a.comments + t.comments,
      shares: a.shares + t.shares,
    }),
    { impressions: 0, likes: 0, comments: 0, shares: 0 },
  );

  const maxImpr = Math.max(
    1,
    ...[...byPlatform.values()].map((v) => v.impressions),
  );

  const topPosts = [...targets]
    .sort(
      (a, b) =>
        b.likes + b.comments + b.shares - (a.likes + a.comments + a.shares),
    )
    .slice(0, 6);

  return (
    <div>
      <PageHeader
        title="Analytics"
        subtitle="Performance across all connected channels."
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Impressions"
          value={compact(totals.impressions)}
          icon={Eye}
          tint="#4f46e5"
          delta={{ value: "23%", up: true }}
        />
        <StatCard
          label="Likes"
          value={compact(totals.likes)}
          icon={Heart}
          tint="#db2777"
          delta={{ value: "15%", up: true }}
        />
        <StatCard
          label="Comments"
          value={compact(totals.comments)}
          icon={MessageCircle}
          tint="#0ea5e9"
          delta={{ value: "4%", up: false }}
        />
        <StatCard
          label="Shares"
          value={compact(totals.shares)}
          icon={Repeat2}
          tint="#16a34a"
          delta={{ value: "9%", up: true }}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Impressions by platform</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {[...byPlatform.entries()].map(([platform, v]) => {
              const meta = getPlatform(platform);
              return (
                <div key={platform}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <PlatformChip platform={platform} />
                    <span className="font-medium text-foreground">
                      {fullNumber(v.impressions)}
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${(v.impressions / maxImpr) * 100}%`,
                        background: meta?.color ?? "#64748b",
                      }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {v.posts} post{v.posts !== 1 && "s"} ·{" "}
                    {compact(v.engagement)} engagements
                  </p>
                </div>
              );
            })}
            {byPlatform.size === 0 && (
              <p className="text-sm text-muted">
                No published posts yet. Analytics populate after your first
                post goes live.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top performing posts</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ul className="divide-y divide-border">
              {topPosts.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-5 py-3.5">
                  <PlatformIcon platform={t.platform} size={30} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-foreground">
                      {t.post.content}
                    </p>
                    <p className="text-xs text-muted">
                      {t.publishedAt
                        ? format(t.publishedAt, "MMM d, yyyy")
                        : "—"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-medium text-foreground">
                    <Heart size={13} className="text-danger" />
                    {compact(t.likes)}
                  </div>
                </li>
              ))}
              {topPosts.length === 0 && (
                <li className="px-5 py-10 text-center text-sm text-muted">
                  Nothing published yet.
                </li>
              )}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
