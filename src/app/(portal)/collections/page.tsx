import React from "react";
import { requirePageEmail } from "@/lib/auth";
import { listDownloadRows, listFavoriteRows } from "@/lib/queries";
import { CollectionsClient } from "@/components/CollectionsClient";

export const dynamic = "force-dynamic";

export default async function CollectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const email = await requirePageEmail();
  const sp = await searchParams;
  const initialTab = sp.tab === "downloads" ? "downloads" : "favorites";

  const favRows = listFavoriteRows(email);
  const dlRows = listDownloadRows(email);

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
          favoritedAt: r.favoritedAt,
          id: r.exam.id,
          title: r.exam.title,
          academicYear: r.exam.academicYear,
          semester: r.exam.semester,
          hasAnswer: r.exam.hasAnswer,
          pageCount: r.exam.pageCount,
          downloadCount: r.exam.downloadCount,
          createdAt: r.exam.createdAt,
          grade: { id: r.grade.id, name: r.grade.name },
          subject: r.subject,
          category: r.category,
        }))}
        initialDownloads={dlRows.map((d) => ({
          id: d.id,
          fileType: d.fileType,
          downloadedAt: d.downloadedAt,
          examId: d.examId,
          examTitle: d.examTitle,
          academicYear: d.academicYear,
          semester: d.semester,
          gradeName: d.gradeName,
          subjectName: d.subjectName,
          subjectColor: d.subjectColor,
          categoryName: d.categoryName,
        }))}
      />
    </div>
  );
}
