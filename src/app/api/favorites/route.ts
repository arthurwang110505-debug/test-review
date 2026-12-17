import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  classes,
  examCategories,
  exams,
  favorites,
  grades,
  subjects,
} from "@/db/schema";
import { logActivity, requireApiUser } from "@/lib/auth";
import { UUID_REGEX } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const rows = await db
    .select({
      favoriteId: favorites.id,
      favoritedAt: favorites.createdAt,
      exam: exams,
      grade: { id: grades.id, name: grades.name, level: grades.level },
      schoolClass: { id: classes.id, name: classes.name },
      subject: {
        id: subjects.id,
        name: subjects.name,
        color: subjects.color,
        code: subjects.code,
      },
      category: { id: examCategories.id, name: examCategories.name },
    })
    .from(favorites)
    .innerJoin(exams, eq(favorites.examId, exams.id))
    .innerJoin(grades, eq(exams.gradeId, grades.id))
    .innerJoin(subjects, eq(exams.subjectId, subjects.id))
    .innerJoin(examCategories, eq(exams.categoryId, examCategories.id))
    .leftJoin(classes, eq(exams.classId, classes.id))
    .where(
      user.role === "admin"
        ? eq(favorites.userId, user.id)
        : and(eq(favorites.userId, user.id), eq(exams.isVisible, true))
    )
    .orderBy(desc(favorites.createdAt));

  return NextResponse.json({
    items: rows.map((r) => ({
      favoriteId: r.favoriteId,
      favoritedAt: r.favoritedAt.toISOString(),
      id: r.exam.id,
      title: r.exam.title,
      academicYear: r.exam.academicYear,
      semester: r.exam.semester,
      hasAnswer: r.exam.hasAnswer,
      pageCount: r.exam.pageCount,
      downloadCount: r.exam.downloadCount,
      createdAt: r.exam.createdAt.toISOString(),
      grade: r.grade,
      schoolClass: r.schoolClass?.id ? r.schoolClass : null,
      subject: r.subject,
      category: r.category,
    })),
  });
}

const postSchema = z.object({
  examId: z.string().regex(UUID_REGEX, "無效的考卷編號"),
});

export async function POST(req: Request) {
  const { user, error } = await requireApiUser();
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

  const examRows = await db
    .select({ id: exams.id, isVisible: exams.isVisible, title: exams.title })
    .from(exams)
    .where(eq(exams.id, examId))
    .limit(1);
  const exam = examRows[0];
  if (!exam || (!exam.isVisible && user.role !== "admin")) {
    return NextResponse.json({ error: "找不到該份考古題。" }, { status: 404 });
  }

  await db
    .insert(favorites)
    .values({ userId: user.id, examId })
    .onConflictDoNothing({ target: [favorites.userId, favorites.examId] });

  await logActivity({
    userId: user.id,
    action: "favorite.add",
    targetType: "exam",
    targetId: examId,
    metadata: { title: exam.title },
    reqHeaders: req.headers,
  });

  return NextResponse.json({ ok: true, isFavorited: true });
}
