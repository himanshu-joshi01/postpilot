import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOptionalSession } from "@/lib/session";

// DELETE /api/accounts/:id — disconnect a social account.
export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/accounts/[id]">,
) {
  const session = await getOptionalSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;

  const account = await db.socialAccount.findFirst({
    where: { id, orgId: session.orgId },
  });
  if (!account) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  await db.socialAccount.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
