import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getExamById } from "@/lib/queries";
import { UUID_REGEX } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "無效的考卷編號。" }, { status: 400 });
  }

  const exam = await getExamById(id, {
    userId: user.id,
    includeHidden: user.role === "admin",
  });

  if (!exam) {
    return NextResponse.json({ error: "找不到該份考古題。" }, { status: 404 });
  }

  return NextResponse.json({ exam });
}
