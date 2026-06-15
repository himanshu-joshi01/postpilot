import { getPlatform, type PlatformId } from "@/lib/platforms";
import { cn } from "@/lib/utils";

// Compact brand glyphs rendered on a colored tile. Paths are simplified
// monochrome marks drawn in white over the brand color.
const PATHS: Record<PlatformId, React.ReactNode> = {
  linkedin: (
    <path
      fill="currentColor"
      d="M6.94 5.5a1.94 1.94 0 1 1-3.88 0 1.94 1.94 0 0 1 3.88 0ZM3.4 8.2h3.1V19H3.4V8.2Zm5.2 0h2.97v1.48h.04c.41-.74 1.43-1.52 2.94-1.52 3.14 0 3.72 2 3.72 4.66V19h-3.1v-4.86c0-1.16-.02-2.65-1.66-2.65-1.66 0-1.91 1.26-1.91 2.57V19H8.6V8.2Z"
    />
  ),
  instagram: (
    <>
      <rect
        x="4"
        y="4"
        width="14"
        height="14"
        rx="4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle
        cx="11"
        cy="11"
        r="3.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle cx="15" cy="7" r="1" fill="currentColor" />
    </>
  ),
  facebook: (
    <path
      fill="currentColor"
      d="M13.5 19v-6.2h2.1l.32-2.45H13.5V8.78c0-.71.2-1.19 1.21-1.19h1.3V5.4c-.23-.03-1-.1-1.9-.1-1.9 0-3.2 1.16-3.2 3.28v1.77H8.7v2.45h2.01V19h2.79Z"
    />
  ),
  x: (
    <path
      fill="currentColor"
      d="M14.2 4.5h2.3l-5 5.73L17.5 18h-4.4l-3.2-4.2L6.2 18H3.9l5.36-6.13L3.6 4.5h4.5l2.9 3.84L14.2 4.5Zm-.8 12.1h1.27L7.2 5.8H5.84l7.56 10.8Z"
    />
  ),
  threads: (
    <path
      fill="currentColor"
      d="M16 10.5c-.1-2.7-1.7-4.5-4.6-4.5-2.3 0-4.5 1.4-4.5 4.9 0 3.4 1.9 5.1 4.5 5.1 2 0 3.3-1.1 3.6-2.6m-3.6-.4c1.6 0 2.7.6 2.7 1.7 0 .9-.8 1.6-2.1 1.6-1 0-1.7-.5-1.7-1.2 0-.8.9-1.3 2.3-1.3 2.6 0 4-1.2 4-3"
      stroke="currentColor"
      strokeWidth="0"
    />
  ),
};

export function PlatformIcon({
  platform,
  size = 32,
  className,
}: {
  platform: string;
  size?: number;
  className?: string;
}) {
  const meta = getPlatform(platform);
  const path = PATHS[platform as PlatformId];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg text-white",
        className,
      )}
      style={{ background: meta?.color ?? "#64748b", width: size, height: size }}
      title={meta?.name ?? platform}
      aria-label={meta?.name ?? platform}
    >
      <svg
        viewBox="0 0 22 22"
        width={size * 0.62}
        height={size * 0.62}
        aria-hidden
      >
        {path}
      </svg>
    </span>
  );
}
