import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { exams } from "@/db/schema";
import { requireApiUser, signFileToken } from "@/lib/auth";
import { UUID_REGEX } from "@/lib/format";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  kind: z.enum(["question", "answer"]).default("question"),
  download: z.boolean().optional().default(false),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "無效的考卷編號。" }, { status: 400 });
  }

  let parsedBody;
  try {
    const json = await req.json();
    parsedBody = bodySchema.safeParse(json);
  } catch {
    parsedBody = bodySchema.safeParse({});
  }

  if (!parsedBody.success) {
    return NextResponse.json({ error: "無效的檔案請求參數。" }, { status: 400 });
  }

  const { kind, download } = parsedBody.data;

  const rows = await db.select().from(exams).where(eq(exams.id, id)).limit(1);
  const exam = rows[0];
  if (!exam || (!exam.isVisible && user.role !== "admin")) {
    return NextResponse.json({ error: "找不到該份考古題。" }, { status: 404 });
  }

  if (kind === "answer" && (!exam.hasAnswer || !exam.answerFileKey)) {
    return NextResponse.json({ error: "此考古題尚未提供答案卷。" }, { status: 404 });
  }

  const { token, expiresAt } = signFileToken({
    userId: user.id,
    examId: exam.id,
    kind,
  });

  const url = `/api/exams/${exam.id}/file?kind=${kind}&token=${encodeURIComponent(token)}${download ? "&download=1" : ""}`;
  return NextResponse.json({ url, expiresAt });
}
