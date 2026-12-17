import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { downloads, examCategories, exams, grades, subjects } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const rows = await db
    .select({
      id: downloads.id,
      fileType: downloads.fileType,
      downloadedAt: downloads.downloadedAt,
      examId: exams.id,
      examTitle: exams.title,
      academicYear: exams.academicYear,
      semester: exams.semester,
      isVisible: exams.isVisible,
      gradeName: grades.name,
      subjectName: subjects.name,
      subjectColor: subjects.color,
      categoryName: examCategories.name,
    })
    .from(downloads)
    .innerJoin(exams, eq(downloads.examId, exams.id))
    .innerJoin(grades, eq(exams.gradeId, grades.id))
    .innerJoin(subjects, eq(exams.subjectId, subjects.id))
    .innerJoin(examCategories, eq(exams.categoryId, examCategories.id))
    .where(eq(downloads.userId, user.id))
    .orderBy(desc(downloads.downloadedAt))
    .limit(100);

  return NextResponse.json({
    items: rows.map((r) => ({
      ...r,
      downloadedAt: r.downloadedAt.toISOString(),
    })),
  });
}
