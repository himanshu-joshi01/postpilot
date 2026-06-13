import type { PlatformId } from "@/lib/platforms";

// Each platform integration is isolated behind this interface so a breaking
// API change on one provider can't take down the others, and so the worker
// has a uniform contract to call.

export interface PublishInput {
  /** Resolved post text for this platform (override or fallback). */
  text: string;
  /** Publicly reachable media URLs (required by some platforms). */
  mediaUrls: string[];
  /** The platform-side account/page id to publish as. */
  externalId: string;
  /** Decrypted OAuth access token. */
  accessToken: string;
}

export interface PublishResult {
  externalPostId: string;
  permalink?: string;
}

export interface PlatformAdapter {
  id: PlatformId;
  /** Publish a single post. Throws on failure (worker records the error). */
  publish(input: PublishInput): Promise<PublishResult>;
}
