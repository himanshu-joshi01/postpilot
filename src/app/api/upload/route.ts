import { NextResponse } from "next/server";
import { getOptionalSession } from "@/lib/session";
import { putMedia } from "@/lib/storage";

// POST /api/upload — accept an image and return a public URL.
//
// Stores to S3/R2 when configured, otherwise local disk (/public/uploads).
// See src/lib/storage.ts. Instagram's API requires a publicly reachable URL,
// so production must use object storage.

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export async function POST(request: Request) {
  const session = await getOptionalSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }
  if (!ALLOWED.includes(file.type)) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, WebP or GIF images are allowed." },
      { status: 400 },
    );
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "File exceeds the 10 MB limit." },
      { status: 400 },
    );
  }

  const ext = file.type.split("/")[1].replace("jpeg", "jpg");
  const url = await putMedia(
    Buffer.from(await file.arrayBuffer()),
    file.type,
    ext,
  );
  return NextResponse.json({ url });
}
