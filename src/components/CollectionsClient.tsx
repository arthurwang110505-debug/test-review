"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Trash2,
} from "lucide-react";
import { formatDate, formatDateTime, getSubjectColor } from "@/lib/format";

export type FavoriteItem = {
  favoriteId: string;
  favoritedAt: string;
  id: string;
  title: string;
  academicYear: number;
  semester: string;
  hasAnswer: boolean;
  pageCount: number;
  downloadCount: number;
  createdAt: string;
  grade: { id: number; name: string };
  subject: { id: number; name: string; color: string };
  category: { id: number; name: string };
};

export type DownloadItem = {
  id: string;
  fileType: "question" | "answer";
  downloadedAt: string;
  examId: string;
  examTitle: string;
  academicYear: number;
  semester: string;
  gradeName: string;
  subjectName: string;
  subjectColor: string;
  categoryName: string;
};

export function CollectionsClient({
  initialTab,
  initialFavorites,
  initialDownloads,
}: {
  initialTab: "favorites" | "downloads";
  initialFavorites: FavoriteItem[];
  initialDownloads: DownloadItem[];
}) {
  const [tab, setTab] = useState<"favorites" | "downloads">(initialTab);
  const [favs, setFavs] = useState(initialFavorites);
  const [removingId, setRemovingId] = useState<string | null>(null);

  async function removeFavorite(examId: string) {
    setRemovingId(examId);
    try {
      const res = await fetch(`/api/favorites/${examId}`, { method: "DELETE" });
      if (res.ok) {
        setFavs((prev) => prev.filter((item) => item.id !== examId));
      }
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="inline-flex items-center rounded-xl bg-white border border-slate-200 p-1">
        <button
          type="button"
          onClick={() => setTab("favorites")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
            tab === "favorites"
              ? "bg-[#1E3A5F] text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Bookmark className="h-4 w-4" />
          我的收藏清單
          <span
            className={`px-1.5 py-0.5 rounded-full text-xs tabular-nums ${
              tab === "favorites"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {favs.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab("downloads")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
            tab === "downloads"
              ? "bg-[#1E3A5F] text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Download className="h-4 w-4" />
          個人下載紀錄
          <span
            className={`px-1.5 py-0.5 rounded-full text-xs tabular-nums ${
              tab === "downloads"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {initialDownloads.length}
          </span>
        </button>
      </div>

      {tab === "favorites" ? (
        favs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 py-16 px-6 text-center">
            <Bookmark className="h-8 w-8 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-900 mb-1">
              目前尚無收藏的考古題
            </h3>
            <p className="text-sm text-slate-500 mb-5">
              瀏覽題庫時點擊右上角書籤圖示，即可將重要考卷收藏於此。
            </p>
            <Link
              href="/exams"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E3A5F] text-white text-sm font-semibold hover:bg-[#152A45]"
            >
              前往探索考古題
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/90 divide-y divide-slate-100 overflow-hidden">
            {favs.map((item) => {
              const c = getSubjectColor(item.subject.color);
              return (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium border ${c.badge}`}
                      >
                        {item.subject.name}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                        {item.grade.name}
                      </span>
                      {item.hasAnswer && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                          <CheckCircle2 className="h-3 w-3 text-amber-600" />
                          含答案
                        </span>
                      )}
                      <span className="text-xs text-slate-400 tabular-nums">
                        收藏於 {formatDate(item.favoritedAt)}
                      </span>
                    </div>
                    <Link
                      href={`/exams/${item.id}`}
                      className="block text-[15px] font-semibold text-slate-900 hover:text-[#1E3A5F]"
                    >
                      {item.title}
                    </Link>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {item.academicYear}學年度 {item.semester}・
                      {item.category.name}・共 {item.pageCount} 頁
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={`/exams/${item.id}`}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-xs font-semibold"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      預覽／列印
                    </Link>
                    <button
                      type="button"
                      disabled={removingId === item.id}
                      onClick={() => removeFavorite(item.id)}
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 text-xs font-medium text-slate-600 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      移除
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : initialDownloads.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 py-16 px-6 text-center">
          <Download className="h-8 w-8 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900 mb-1">
            尚無下載紀錄
          </h3>
          <p className="text-sm text-slate-500">
            當您下載任何題目卷或答案卷 PDF 時，系統會自動記錄於此方便日後查找。
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/90 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">考卷名稱</th>
                <th className="py-3 px-3">科目／年級</th>
                <th className="py-3 px-3">檔案類型</th>
                <th className="py-3 px-3">下載時間</th>
                <th className="py-3 px-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {initialDownloads.map((dl) => {
                const c = getSubjectColor(dl.subjectColor);
                return (
                  <tr key={dl.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 max-w-[320px]">
                      <Link
                        href={`/exams/${dl.examId}`}
                        className="font-medium text-slate-900 hover:text-[#1E3A5F] line-clamp-1"
                      >
                        {dl.examTitle}
                      </Link>
                      <p className="text-xs text-slate-400 tabular-nums">
                        {dl.academicYear}學年度 {dl.semester}・{dl.categoryName}
                      </p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border mr-1.5 ${c.badge}`}
                      >
                        {dl.subjectName}
                      </span>
                      <span className="text-xs text-slate-600">
                        {dl.gradeName}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {dl.fileType === "answer" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                          <CheckCircle2 className="h-3 w-3 text-amber-600" />
                          答案卷
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                          <FileText className="h-3 w-3 text-slate-500" />
                          題目卷
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                      {formatDateTime(dl.downloadedAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <Link
                        href={`/exams/${dl.examId}`}
                        className="text-xs font-semibold text-[#1E3A5F] hover:underline"
                      >
                        查看考卷
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
