import { cn } from "@/lib/utils";
import { getPlatform } from "@/lib/platforms";

type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "primary";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-muted text-muted border-border",
  success: "bg-success-soft text-success border-green-200",
  warning: "bg-warning-soft text-warning border-amber-200",
  danger: "bg-danger-soft text-danger border-red-200",
  info: "bg-sky-50 text-sky-700 border-sky-200",
  primary: "bg-primary-soft text-primary border-indigo-200",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const STATUS_TONE: Record<string, Tone> = {
  published: "success",
  scheduled: "info",
  publishing: "warning",
  draft: "neutral",
  partial: "warning",
  failed: "danger",
  connected: "success",
  expired: "warning",
  revoked: "danger",
  error: "danger",
  pending: "neutral",
  skipped: "neutral",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={STATUS_TONE[status] ?? "neutral"}>
      <span className="capitalize">{status}</span>
    </Badge>
  );
}

/** Small colored dot + name chip for a platform. */
export function PlatformChip({ platform }: { platform: string }) {
  const meta = getPlatform(platform);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-muted px-2 py-0.5 text-xs font-medium text-foreground">
      <span
        className="h-2 w-2 rounded-full"
        style={{ background: meta?.color ?? "#64748b" }}
      />
      {meta?.name ?? platform}
    </span>
  );
}
