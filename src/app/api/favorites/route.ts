import { NextResponse } from "next/server";
import { z } from "zod";
import { logActivity, requireApiEmail } from "@/lib/auth";
import { UUID_REGEX } from "@/lib/format";
import { listFavoriteRows } from "@/lib/queries";
import { mutateStore, newId, nowIso } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const { email, error } = await requireApiEmail();
  if (error) return error;

  const rows = listFavoriteRows(email);

  return NextResponse.json({
    items: rows.map((r) => ({
      favoriteId: r.favoriteId,
      favoritedAt: r.favoritedAt,
      id: r.exam.id,
      title: r.exam.title,
      academicYear: r.exam.academicYear,
      semester: r.exam.semester,
      hasAnswer: r.exam.hasAnswer,
      pageCount: r.exam.pageCount,
      downloadCount: r.exam.downloadCount,
      createdAt: r.exam.createdAt,
      grade: r.grade,
      schoolClass: r.schoolClass,
      subject: r.subject,
      category: r.category,
    })),
  });
}

const postSchema = z.object({
  examId: z.string().regex(UUID_REGEX, "無效的考卷編號"),
});

export async function POST(req: Request) {
  const { email, error } = await requireApiEmail();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "無效的請求內容。" }, { status: 400 });
  }

  const parsed = postSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "無效的考卷編號。" }, { status: 400 });
  }

  const { examId } = parsed.data;

  const examTitle = mutateStore((store) => {
    const exam = store.exams.find((e) => e.id === examId);
    if (!exam || !exam.isVisible) return null;
    const exists = store.favorites.some(
      (f) => f.email === email && f.examId === examId
    );
    if (!exists) {
      store.favorites.push({ id: newId(), email, examId, createdAt: nowIso() });
    }
    return exam.title;
  });

  if (examTitle === null) {
    return NextResponse.json({ error: "找不到該份考古題。" }, { status: 404 });
  }

  await logActivity({
    email,
    action: "favorite.add",
    targetType: "exam",
    targetId: examId,
    metadata: { title: examTitle },
    reqHeaders: req.headers,
  });

  return NextResponse.json({ ok: true, isFavorited: true });
}
