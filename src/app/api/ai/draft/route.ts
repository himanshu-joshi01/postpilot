import { NextResponse } from "next/server";
import { getOptionalSession } from "@/lib/session";
import { generateDraft } from "@/lib/ai";

// POST /api/ai/draft — generate a post draft with Gemini.
// Body: { topic: string, tone?: string, platforms?: string[] }
export async function POST(request: Request) {
  const session = await getOptionalSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const topic: string = (body.topic ?? "").trim();
  if (!topic) {
    return NextResponse.json(
      { error: "Tell me what the post should be about." },
      { status: 400 },
    );
  }

  try {
    const result = await generateDraft({
      topic,
      tone: body.tone,
      platforms: Array.isArray(body.platforms) ? body.platforms : [],
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("AI draft failed:", err);
    return NextResponse.json(
      { error: "Could not generate a draft. Please try again." },
      { status: 502 },
    );
  }
}
