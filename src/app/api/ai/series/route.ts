import { NextResponse } from "next/server";
import { getOptionalSession } from "@/lib/session";
import { generateSeries, MAX_SERIES } from "@/lib/ai";

// POST /api/ai/series — generate a content series (multiple distinct structured
// posts) from a single theme, for weekly/batch scheduling.
// Body: { topic: string, count: number, tone?: string, platforms?: string[] }
export async function POST(request: Request) {
  const session = await getOptionalSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const topic: string = (body.topic ?? "").trim();
  if (!topic) {
    return NextResponse.json(
      { error: "Tell me what the series should be about." },
      { status: 400 },
    );
  }

  const count = Math.max(
    1,
    Math.min(MAX_SERIES, Number(body.count) || 1),
  );

  try {
    const result = await generateSeries(
      {
        topic,
        tone: body.tone,
        platforms: Array.isArray(body.platforms) ? body.platforms : [],
      },
      count,
    );
    return NextResponse.json(result);
  } catch (err) {
    console.error("AI series failed:", err);
    return NextResponse.json(
      { error: "Could not generate the series. Please try again." },
      { status: 502 },
    );
  }
}
