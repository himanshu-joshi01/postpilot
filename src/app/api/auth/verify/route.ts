import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { consumeAuthToken } from "@/lib/auth";

// GET /api/auth/verify?token=... — confirm a user's email address.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? "";
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";

  const userId = await consumeAuthToken(token, "verify");
  if (!userId) {
    return NextResponse.redirect(`${appUrl}/dashboard?verify=invalid`);
  }
  await db.user.update({
    where: { id: userId },
    data: { emailVerifiedAt: new Date() },
  });
  return NextResponse.redirect(`${appUrl}/dashboard?verify=success`);
}
