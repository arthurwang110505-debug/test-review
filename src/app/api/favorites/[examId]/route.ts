import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { favorites } from "@/db/schema";
import { logActivity, requireApiUser } from "@/lib/auth";
import { UUID_REGEX } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function DELETE(
  req: Request,
  context: { params: Promise<{ examId: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { examId } = await context.params;
  if (!UUID_REGEX.test(examId)) {
    return NextResponse.json({ error: "無效的考卷編號。" }, { status: 400 });
  }

  await db
    .delete(favorites)
    .where(and(eq(favorites.userId, user.id), eq(favorites.examId, examId)));

  await logActivity({
    userId: user.id,
    action: "favorite.remove",
    targetType: "exam",
    targetId: examId,
    reqHeaders: req.headers,
  });

  return NextResponse.json({ ok: true, isFavorited: false });
}
