import type { PlatformId } from "@/lib/platforms";
import type { PlatformAdapter } from "./adapter";
import { instagramAdapter } from "./instagram";
import { linkedinAdapter } from "./linkedin";
import { xquikAdapter } from "./xquik";

const adapters: Partial<Record<PlatformId, PlatformAdapter>> = {
  linkedin: linkedinAdapter,
  instagram: instagramAdapter,
  x: xquikAdapter,
};

export function getAdapter(platform: string): PlatformAdapter {
  const adapter = adapters[platform as PlatformId];
  if (!adapter) {
    throw new Error(`No publish adapter for platform: ${platform}`);
  }
  return adapter;
}

export type { PlatformAdapter, PublishInput, PublishResult } from "./adapter";
