import { Heart, MessageCircle, Repeat2, Send, Bookmark } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { PlatformIcon } from "@/components/ui/platform-icon";
import { getPlatform, type PlatformId } from "@/lib/platforms";

// Renders a network-accurate preview so users see exactly what will post.
export function PostPreview({
  platform,
  content,
  media,
  author,
}: {
  platform: PlatformId;
  content: string;
  media: string[];
  author: string;
}) {
  const meta = getPlatform(platform)!;
  const name = author || meta.name + " account";
  const body = content || "Your post text will appear here…";

  if (platform === "instagram") {
    return (
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
        <div className="flex items-center gap-2.5 px-3 py-2.5">
          <Avatar name={name} size={30} />
          <span className="text-sm font-semibold">{name}</span>
          <PlatformIcon platform={platform} size={20} className="ml-auto" />
        </div>
        <div className="aspect-square w-full bg-surface-muted">
          {media[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={media[0]} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-subtle">
              Instagram requires an image or video
            </div>
          )}
        </div>
        <div className="flex items-center gap-4 px-3 pt-2.5 text-foreground">
          <Heart size={20} />
          <MessageCircle size={20} />
          <Send size={20} />
          <Bookmark size={20} className="ml-auto" />
        </div>
        <p className="px-3 py-2 text-sm">
          <span className="font-semibold">{name}</span>{" "}
          <span className="whitespace-pre-wrap text-foreground/90">{body}</span>
        </p>
      </div>
    );
  }

  // LinkedIn / Facebook / X style feed card.
  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
      <div className="flex items-center gap-2.5 p-3">
        <Avatar name={name} size={42} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-tight">{name}</p>
          <p className="text-xs text-muted">Now · Public</p>
        </div>
        <PlatformIcon platform={platform} size={22} />
      </div>
      <p className="whitespace-pre-wrap px-3 pb-3 text-sm leading-relaxed text-foreground/90">
        {body}
      </p>
      {media[0] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={media[0]} alt="" className="max-h-72 w-full object-cover" />
      )}
      <div className="flex items-center gap-6 border-t border-border px-4 py-2.5 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Heart size={15} /> Like
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MessageCircle size={15} /> Comment
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Repeat2 size={15} /> Repost
        </span>
      </div>
    </div>
  );
}
