// Single source of truth for platform metadata. Both the UI (badges, colors,
// validation hints) and the publishing worker read from here.

export type PlatformId =
  | "linkedin"
  | "instagram"
  | "facebook"
  | "x"
  | "threads";

export interface PlatformMeta {
  id: PlatformId;
  name: string;
  /** Brand color used for badges/accents. */
  color: string;
  /** Max characters allowed in a single post. */
  charLimit: number;
  /** Whether at least one media item is required to publish. */
  requiresMedia: boolean;
  /** True once the publish adapter is implemented & app review is approved. */
  liveCapable: boolean;
  /** Short note about access requirements, shown in the Accounts UI. */
  accessNote: string;
}

export const PLATFORMS: Record<PlatformId, PlatformMeta> = {
  linkedin: {
    id: "linkedin",
    name: "LinkedIn",
    color: "#0A66C2",
    charLimit: 3000,
    requiresMedia: false,
    liveCapable: true,
    accessNote:
      "Requires LinkedIn 'Share on LinkedIn' / Community Management API approval.",
  },
  instagram: {
    id: "instagram",
    name: "Instagram",
    color: "#E4405F",
    charLimit: 2200,
    requiresMedia: true,
    liveCapable: true,
    accessNote:
      "Business/Creator account linked to a Facebook Page (Graph API). No personal accounts.",
  },
  facebook: {
    id: "facebook",
    name: "Facebook",
    color: "#1877F2",
    charLimit: 63206,
    requiresMedia: false,
    liveCapable: false,
    accessNote: "Facebook Page posting via Graph API. Adapter planned.",
  },
  x: {
    id: "x",
    name: "X",
    color: "#111827",
    charLimit: 280,
    requiresMedia: false,
    liveCapable: true,
    accessNote:
      "Set XQUIK_API_KEY and XQUIK_ACCOUNT for live publishing through Xquik.",
  },
  threads: {
    id: "threads",
    name: "Threads",
    color: "#000000",
    charLimit: 500,
    requiresMedia: false,
    liveCapable: false,
    accessNote: "Threads API. Adapter planned.",
  },
};

export const PLATFORM_LIST = Object.values(PLATFORMS);

export function getPlatform(id: string): PlatformMeta | undefined {
  return PLATFORMS[id as PlatformId];
}

/** Validate post text against a platform's limits. Returns an error or null. */
export function validateForPlatform(
  platform: PlatformId,
  text: string,
  mediaCount: number,
): string | null {
  const meta = PLATFORMS[platform];
  if (!meta) return `Unknown platform: ${platform}`;
  if (text.length > meta.charLimit) {
    return `${meta.name}: ${text.length}/${meta.charLimit} characters (over limit).`;
  }
  if (meta.requiresMedia && mediaCount === 0) {
    return `${meta.name} requires at least one image or video.`;
  }
  return null;
}
