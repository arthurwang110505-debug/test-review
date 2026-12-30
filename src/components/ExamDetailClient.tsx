"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  EyeOff,
  FileText,
  Printer,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import type { ExamListItem } from "@/lib/queries";
import { formatDate, formatFileSize, getSubjectColor } from "@/lib/format";
import { FavoriteButton } from "./ExamCard";
import { SecureDownloadButton } from "./SecureDownloadButton";
import { PdfViewer } from "./PdfViewer";

export function ExamDetailClient({
  exam,
  relatedExams,
  uploadFormUrl,
}: {
  exam: ExamListItem;
  relatedExams: ExamListItem[];
  /** 一般使用者投稿考古題的 Google 表單連結 */
  uploadFormUrl: string;
}) {
  const [activeKind, setActiveKind] = useState<"question" | "answer">("question");
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [downloadCount, setDownloadCount] = useState(exam.downloadCount);

  const color = getSubjectColor(exam.subject.color);

  async function triggerQuickDownload(kind: "question" | "answer") {
    try {
      const res = await fetch(`/api/exams/${exam.id}/signed-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, download: true }),
      });
      const data = (await res.json()) as { url?: string };
      if (res.ok && data.url) {
        const a = document.createElement("a");
        a.href = data.url;
        a.rel = "noopener";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setDownloadCount((c) => c + 1);
      }
    } catch {
      // ignore
    }
  }

  return (
    <div className="print-hide flex flex-col lg:flex-row gap-6 items-start">
      {/* Main: PDF.js Interactive Preview */}
      <div className="flex-1 min-w-0 w-full">
        <PdfViewer
          examId={exam.id}
          examTitle={exam.title}
          hasAnswer={exam.hasAnswer}
          activeKind={activeKind}
          onKindChange={setActiveKind}
          printModalOpen={printModalOpen}
          onPrintModalChange={setPrintModalOpen}
          onDownload={triggerQuickDownload}
        />
      </div>

      {/* Side: Metadata & Action Panel */}
      <aside className="w-full lg:w-82 shrink-0 space-y-4 lg:sticky lg:top-22">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium border ${color.badge}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${color.dot}`} />
              {exam.subject.name}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
              {exam.grade.name}
              {exam.schoolClass ? ` ${exam.schoolClass.name}` : ""}
            </span>
            {exam.hasAnswer ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                <CheckCircle2 className="h-3 w-3 text-amber-600" />
                含答案卷
              </span>
            ) : (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-500">
                僅題目卷
              </span>
            )}
            {!exam.isVisible && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
                <EyeOff className="h-3 w-3" />
                目前隱藏
              </span>
            )}
          </div>

          <h1 className="text-lg font-bold text-slate-900 leading-snug">
            {exam.title}
          </h1>

          {exam.description && (
            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 rounded-xl p-3 border border-slate-100">
              {exam.description}
            </p>
          )}

          {/* Primary Actions */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => setPrintModalOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              一鍵列印（A4 / 黑白）
            </button>

            <SecureDownloadButton
              examId={exam.id}
              kind="question"
              label="下載題目卷 PDF"
              onDownloaded={() => setDownloadCount((c) => c + 1)}
              className="bg-slate-900 hover:bg-slate-800 text-white"
            />

            {exam.hasAnswer && (
              <SecureDownloadButton
                examId={exam.id}
                kind="answer"
                label="下載答案卷 PDF"
                onDownloaded={() => setDownloadCount((c) => c + 1)}
                className="bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300"
              />
            )}

            <FavoriteButton
              examId={exam.id}
              initialFavorited={exam.isFavorited}
              variant="full"
            />
          </div>

          {/* Metadata Table */}
          <dl className="pt-3 border-t border-slate-100 space-y-2 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">學年度／學期</dt>
              <dd className="font-medium text-slate-900 tabular-nums">
                {exam.academicYear}學年度 {exam.semester}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">考試類型</dt>
              <dd className="font-medium text-slate-900">{exam.category.name}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">適用年級</dt>
              <dd className="font-medium text-slate-900">
                {exam.grade.name}
                {exam.schoolClass ? `（${exam.schoolClass.name}）` : ""}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">題目卷頁數</dt>
              <dd className="font-medium text-slate-900 tabular-nums">
                {exam.pageCount} 頁（{formatFileSize(exam.questionFileSize)}）
              </dd>
            </div>
            {exam.hasAnswer && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">答案卷頁數</dt>
                <dd className="font-medium text-slate-900 tabular-nums">
                  {exam.answerPageCount} 頁（
                  {formatFileSize(exam.answerFileSize)}）
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">上傳日期</dt>
              <dd className="font-medium text-slate-900 tabular-nums">
                {formatDate(exam.createdAt)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">上傳者</dt>
              <dd className="font-medium text-slate-900 truncate">
                {"網站製作者"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">累計下載次數</dt>
              <dd className="font-semibold text-[#1E3A5F] tabular-nums">
                {downloadCount} 次
              </dd>
            </div>
          </dl>

          <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span>採用短效期個人簽章授權串流，請勿外流檔案。</span>
          </div>

          {uploadFormUrl && (
            <a
              href={uploadFormUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              投稿其他考古題（Google 表單）
            </a>
          )}
        </div>

        {/* Related Exams */}
        {relatedExams.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5">
            <h2 className="text-sm font-bold text-slate-900 mb-3">
              同科相關考古題
            </h2>
            <div className="space-y-2.5">
              {relatedExams.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/exams/${rel.id}`}
                  className="flex items-start gap-2.5 group"
                >
                  <FileText className="h-4 w-4 text-slate-400 group-hover:text-[#1E3A5F] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-800 group-hover:text-[#1E3A5F] line-clamp-2 leading-snug">
                      {rel.title}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                      {rel.grade.name}・{rel.academicYear}學年・
                      {rel.category.name}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
