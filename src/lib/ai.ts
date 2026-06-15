import "server-only";
import { GoogleGenAI, Type } from "@google/genai";
import { getPlatform } from "@/lib/platforms";

// AI drafting via the Google Gemini API. Generates on-brand, *structured*
// social posts (hook + body + bullet points + CTA) tailored to the selected
// platforms — not a flat paragraph. Falls back to a deterministic template when
// no GEMINI_API_KEY is configured, so the feature is usable without a key.

const MODEL = process.env.AI_MODEL || "gemini-2.5-flash";

// Cap how many distinct posts we ask the model for in one batch call — keeps
// latency and output-token use sane. Batch schedules with more slots than this
// cycle back through the generated set (see route handling).
export const MAX_SERIES = 14;

export function isAIConfigured(): boolean {
  return !!process.env.GEMINI_API_KEY;
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  // Reads GEMINI_API_KEY from the environment.
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

export interface DraftRequest {
  topic: string;
  tone?: string;
  platforms: string[];
}

export interface DraftResult {
  content: string;
  source: "gemini" | "fallback";
}

export interface SeriesResult {
  contents: string[];
  source: "gemini" | "fallback";
}

// The shape the model returns for each post. We assemble these fields into the
// final formatted text ourselves so spacing/bullets are consistent regardless
// of how the model lays things out.
interface StructuredPost {
  headline: string;
  intro?: string;
  bullets?: string[];
  closing?: string;
  hashtags?: string[];
}

/** Render a structured post into clean plain text (what LinkedIn/IG display). */
function assemble(post: StructuredPost): string {
  const parts: string[] = [];
  if (post.headline?.trim()) parts.push(post.headline.trim());
  if (post.intro?.trim()) parts.push(post.intro.trim());
  if (post.bullets?.length) {
    parts.push(
      post.bullets
        .map((b) => b.trim())
        .filter(Boolean)
        .map((b) => `• ${b}`)
        .join("\n"),
    );
  }
  if (post.closing?.trim()) parts.push(post.closing.trim());
  let text = parts.join("\n\n");
  if (post.hashtags?.length) {
    const tags = post.hashtags
      .map((h) => h.trim())
      .filter(Boolean)
      .map((h) => (h.startsWith("#") ? h : `#${h.replace(/\s+/g, "")}`))
      .join(" ");
    if (tags) text += `\n\n${tags}`;
  }
  return text.trim();
}

const POST_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    headline: {
      type: Type.STRING,
      description: "A strong, scroll-stopping hook / heading line.",
    },
    intro: {
      type: Type.STRING,
      description: "One or two sentences of context after the hook.",
    },
    bullets: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "3-5 concise key points, each one line, no leading bullet glyph.",
    },
    closing: {
      type: Type.STRING,
      description: "A closing line or call to action / question.",
    },
    hashtags: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Relevant hashtags without the # symbol.",
    },
  },
  required: ["headline", "bullets"],
};

// Build the shared system instruction for one or many posts.
function buildSystem(platforms: string[], tone: string | undefined, count: number) {
  const charLimit = Math.min(
    ...platforms.map((p) => getPlatform(p)?.charLimit ?? 3000),
  );
  const names = platforms.map((p) => getPlatform(p)?.name ?? p).join(", ");
  return [
    "You are an expert social media copywriter for a busy founder.",
    "Write ready-to-publish, well-structured posts — a strong hook headline,",
    "a short intro, 3-5 punchy bullet points, and a closing line or question.",
    "No preamble, no commentary, no markdown symbols (the app formats bullets).",
    `Target networks: ${names}. Each post must stay under ${charLimit} characters once formatted.`,
    "Be specific and concrete; avoid clichés and hype.",
    platforms.includes("instagram")
      ? "A few tasteful hashtags are appropriate."
      : "Use at most two hashtags, and only if they add value.",
    `Tone: ${tone || "professional and warm"}.`,
    count > 1
      ? `Produce exactly ${count} DISTINCT posts that together form a cohesive content series — each must take a different angle, story, or sub-topic so they never feel repetitive.`
      : "Produce exactly 1 post.",
  ].join(" ");
}

// Single call to the model that returns `count` structured posts.
async function callModel(
  req: DraftRequest,
  platforms: string[],
  count: number,
): Promise<StructuredPost[]> {
  const system = buildSystem(platforms, req.tone, count);

  const response = await getClient().models.generateContent({
    model: MODEL,
    contents:
      count > 1
        ? `Write a ${count}-post content series on this theme: ${req.topic}`
        : `Write a post about: ${req.topic}`,
    config: {
      systemInstruction: system,
      // Scale the budget with the number of posts requested.
      maxOutputTokens: Math.min(8192, 768 + count * 512),
      // Disable "thinking" so the budget goes to the answer.
      thinkingConfig: { thinkingBudget: 0 },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          posts: {
            type: Type.ARRAY,
            items: POST_SCHEMA,
            description: `Exactly ${count} structured post object(s).`,
          },
        },
        required: ["posts"],
      },
    },
  });

  const text = response.text;
  if (!text) throw new Error("No content returned from the model.");
  const parsed = JSON.parse(text) as { posts?: StructuredPost[] };
  const posts = parsed.posts ?? [];
  if (posts.length === 0) throw new Error("Model returned no posts.");
  return posts;
}

/** Generate a single structured post. */
export async function generateDraft(req: DraftRequest): Promise<DraftResult> {
  const platforms = req.platforms.length ? req.platforms : ["linkedin"];
  if (!isAIConfigured()) {
    return { content: fallbackDraft(req, platforms, 0), source: "fallback" };
  }
  const [post] = await callModel(req, platforms, 1);
  return { content: assemble(post), source: "gemini" };
}

/** Generate `count` distinct structured posts for a content series. */
export async function generateSeries(
  req: DraftRequest,
  count: number,
): Promise<SeriesResult> {
  const platforms = req.platforms.length ? req.platforms : ["linkedin"];
  const want = Math.max(1, Math.min(MAX_SERIES, count));

  if (!isAIConfigured()) {
    return {
      contents: Array.from({ length: want }, (_, i) =>
        fallbackDraft(req, platforms, i),
      ),
      source: "fallback",
    };
  }

  const posts = await callModel(req, platforms, want);
  return { contents: posts.map(assemble), source: "gemini" };
}

// Deterministic, still-structured fallback when no API key is set. `variant`
// shifts the angle so a series doesn't render identical copies.
function fallbackDraft(
  req: DraftRequest,
  platforms: string[],
  variant: number,
): string {
  const angles = [
    "One thing I learned about",
    "A quick take on",
    "Why I keep coming back to",
    "The hard part of",
    "What most people miss about",
  ];
  const headline = `${angles[variant % angles.length]} ${req.topic}`;
  const tags = platforms.includes("instagram")
    ? ["buildinpublic", "startup"]
    : ["buildinpublic"];
  return assemble({
    headline,
    intro: "Here's the short version 👇",
    bullets: [
      "Key point one",
      "Key point two",
      "Key point three",
    ],
    closing:
      "What would you add? (Demo draft — set GEMINI_API_KEY to generate with Gemini.)",
    hashtags: tags,
  });
}
