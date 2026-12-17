import React from "react";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  downloads,
  examCategories,
  exams,
  favorites,
  grades,
  subjects,
} from "@/db/schema";
import { requirePageUser } from "@/lib/auth";
import { CollectionsClient } from "@/components/CollectionsClient";

export const dynamic = "force-dynamic";

export default async function CollectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requirePageUser();
  const sp = await searchParams;
  const initialTab = sp.tab === "downloads" ? "downloads" : "favorites";

  const [favRows, dlRows] = await Promise.all([
    db
      .select({
        favoriteId: favorites.id,
        favoritedAt: favorites.createdAt,
        exam: exams,
        grade: { id: grades.id, name: grades.name },
        subject: { id: subjects.id, name: subjects.name, color: subjects.color },
        category: { id: examCategories.id, name: examCategories.name },
      })
      .from(favorites)
      .innerJoin(exams, eq(favorites.examId, exams.id))
      .innerJoin(grades, eq(exams.gradeId, grades.id))
      .innerJoin(subjects, eq(exams.subjectId, subjects.id))
      .innerJoin(examCategories, eq(exams.categoryId, examCategories.id))
      .where(
        user.role === "admin"
          ? eq(favorites.userId, user.id)
          : and(eq(favorites.userId, user.id), eq(exams.isVisible, true))
      )
      .orderBy(desc(favorites.createdAt)),
    db
      .select({
        id: downloads.id,
        fileType: downloads.fileType,
        downloadedAt: downloads.downloadedAt,
        examId: exams.id,
        examTitle: exams.title,
        academicYear: exams.academicYear,
        semester: exams.semester,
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
      .limit(100),
  ]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          個人收藏與下載紀錄
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          快速管理您收藏的重點考卷，並追蹤曾下載過的題目與答案卷。
        </p>
      </div>

      <CollectionsClient
        initialTab={initialTab}
        initialFavorites={favRows.map((r) => ({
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
          subject: r.subject,
          category: r.category,
        }))}
        initialDownloads={dlRows.map((d) => ({
          ...d,
          downloadedAt: d.downloadedAt.toISOString(),
        }))}
      />
    </div>
  );
}
