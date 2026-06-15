import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { S3Client } from "@aws-sdk/client-s3";

// Pluggable media storage.
//   • S3 / Cloudflare R2 when configured (S3_BUCKET set) — returns a public URL.
//   • Local disk otherwise (/public/uploads) — zero-setup for local dev.
//
// Instagram's API requires a publicly reachable media URL, so production must
// use object storage (S3_PUBLIC_URL pointing at a public bucket or CDN).

export function isObjectStorageConfigured(): boolean {
  return !!process.env.S3_BUCKET && !!process.env.S3_ACCESS_KEY_ID;
}

let s3: S3Client | null = null;
async function getS3(): Promise<S3Client> {
  if (!s3) {
    const { S3Client } = await import("@aws-sdk/client-s3");
    s3 = new S3Client({
      region: process.env.S3_REGION || "auto",
      // R2 / MinIO need a custom endpoint + path-style addressing.
      ...(process.env.S3_ENDPOINT
        ? { endpoint: process.env.S3_ENDPOINT, forcePathStyle: true }
        : {}),
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      },
    });
  }
  return s3;
}

/** Store a media buffer and return its public URL. */
export async function putMedia(
  buffer: Buffer,
  contentType: string,
  ext: string,
): Promise<string> {
  const key = `uploads/${randomBytes(12).toString("hex")}.${ext}`;

  if (isObjectStorageConfigured()) {
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    const client = await getS3();
    await client.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET!,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      }),
    );
    const base =
      process.env.S3_PUBLIC_URL?.replace(/\/$/, "") ??
      `https://${process.env.S3_BUCKET}.s3.${process.env.S3_REGION}.amazonaws.com`;
    return `${base}/${key}`;
  }

  // Local disk fallback.
  const abs = path.join(process.cwd(), "public", key);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, buffer);
  return `/${key}`;
}
