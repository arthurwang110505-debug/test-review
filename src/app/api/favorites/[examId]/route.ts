import { NextResponse } from "next/server";
import { logActivity, requireApiEmail } from "@/lib/auth";
import { UUID_REGEX } from "@/lib/format";
import { mutateStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function DELETE(
  req: Request,
  context: { params: Promise<{ examId: string }> }
) {
  const { email, error } = await requireApiEmail();
  if (error) return error;

  const { examId } = await context.params;
  if (!UUID_REGEX.test(examId)) {
    return NextResponse.json({ error: "無效的考卷編號。" }, { status: 400 });
  }

  mutateStore((store) => {
    store.favorites = store.favorites.filter(
      (f) => !(f.email === email && f.examId === examId)
    );
  });

  await logActivity({
    email,
    action: "favorite.remove",
    targetType: "exam",
    targetId: examId,
    reqHeaders: req.headers,
  });

  return NextResponse.json({ ok: true, isFavorited: false });
}
