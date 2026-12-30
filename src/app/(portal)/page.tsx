import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Clock,
  Download,
  FileText,
  Flame,
  FileUp,
  GraduationCap,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { downloads, exams, favorites } from "@/db/schema";
import { isAuthorEmail, requirePageEmail } from "@/lib/auth";
import { config } from "@/lib/config";
import {
  AUTH_ERROR_MESSAGES,
  formatDate,
  getGreeting,
  getSubjectColor,
} from "@/lib/format";
import { getTaxonomies, queryExams } from "@/lib/queries";
import { ExamCard } from "@/components/ExamCard";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const email = await requirePageEmail();
  const isAuthor = isAuthorEmail(email);
  const displayName = email.split("@")[0] || email;
  const sp = await searchParams;
  const alertMsg = sp.error ? AUTH_ERROR_MESSAGES[sp.error] || null : null;

  const [
    taxonomies,
    latestResult,
    popularResult,
    updatedResult,
    userCounts,
    totalVisible,
  ] = await Promise.all([
    getTaxonomies(true),
    queryExams({ sort: "newest", pageSize: 6, email }),
    queryExams({ sort: "popular", pageSize: 5, email }),
    queryExams({ sort: "updated", pageSize: 5, email }),
    Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(favorites)
        .where(eq(favorites.email, email)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(downloads)
        .where(eq(downloads.email, email)),
    ]),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(exams)
      .where(eq(exams.isVisible, true)),
  ]);

  const favCount = userCounts[0][0]?.count ?? 0;
  const downloadCount = userCounts[1][0]?.count ?? 0;
  const visibleExamCount = totalVisible[0]?.count ?? 0;

  const gradesWithCounts = taxonomies.grades as ((typeof taxonomies.grades)[number] & {
    examCount: number;
  })[];
  const subjectsWithCounts =
    taxonomies.subjects as ((typeof taxonomies.subjects)[number] & {
      examCount: number;
    })[];

  const latestYear = taxonomies.academicYears[0]?.year;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {alertMsg && (
        <div
          role="alert"
          className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>{alertMsg}</span>
        </div>
      )}

      {/* Hero Search Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1E3A5F] via-[#1B3557] to-[#132640] text-white px-6 py-8 sm:px-10 sm:py-11 shadow-sm">
        <div
          className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-amber-400/10 blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute left-1/3 -bottom-24 h-64 w-64 rounded-full bg-blue-400/10 blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs text-blue-100 mb-4">
            <span>
              {getGreeting()}，{displayName}
            </span>
            <span className="text-white/30">•</span>
            <span className="tabular-nums">
              {config.schoolName}目前收錄 {visibleExamCount} 份公開試題
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2.5">
            快速搜尋校內歷屆考古題
          </h1>
          <p className="text-sm sm:text-[15px] text-blue-100/85 mb-6 max-w-2xl">
            輸入年級、科目、學年度或關鍵字，立即線上預覽 PDF、查看參考答案或使用 A4 黑白列印。
          </p>

          <form
            action="/exams"
            method="GET"
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <div className="relative flex-1">
              <Search className="h-5 w-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                name="q"
                placeholder="搜尋考卷標題、科目、年級或年度（例如：113 高二 數學 段考）"
                aria-label="搜尋考古題"
                className="w-full h-12 sm:h-13 pl-12 pr-4 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 text-sm sm:text-[15px] shadow-md shadow-slate-950/10 border border-transparent focus:border-amber-300 focus:ring-2 focus:ring-amber-300/40 outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-12 sm:h-13 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer shrink-0 inline-flex items-center justify-center gap-2 shadow-md shadow-slate-950/10"
            >
              <Search className="h-4 w-4" />
              搜尋題庫
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2 mt-4 text-xs">
            <span className="text-blue-200/75 mr-0.5">快速篩選：</span>
            <Link
              href="/exams?hasAnswer=true"
              className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors"
            >
              僅看含答案卷
            </Link>
            {latestYear && (
              <Link
                href={`/exams?academicYear=${latestYear}`}
                className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors tabular-nums"
              >
                {latestYear} 學年度
              </Link>
            )}
            <Link
              href="/exams?q=第一次段考"
              className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors"
            >
              第一次段考
            </Link>
            <Link
              href="/exams?q=模擬考"
              className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors"
            >
              全校模擬考
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Grade Selection & Personal Entry */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-[#1E3A5F]" />
              <h2 className="text-base font-bold text-slate-900">年級快速選擇</h2>
            </div>
            <Link
              href="/exams"
              className="text-xs font-medium text-[#1E3A5F] hover:underline inline-flex items-center gap-1"
            >
              進階篩選
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
            {gradesWithCounts.map((grade) => (
              <Link
                key={grade.id}
                href={`/exams?gradeId=${grade.id}`}
                className="group flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-[#1E3A5F] hover:border-[#1E3A5F] py-3.5 px-2 transition-all"
              >
                <span className="text-[10px] font-medium text-slate-400 group-hover:text-blue-200 mb-0.5">
                  {grade.level}
                </span>
                <span className="text-base font-bold text-slate-900 group-hover:text-white">
                  {grade.name}
                </span>
                <span className="text-[11px] text-slate-500 group-hover:text-blue-100 mt-1 tabular-nums">
                  {grade.examCount} 份
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* Personal Collections & Admin Shortcut */}
        <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-3">
          <Link
            href="/collections"
            className="flex items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200/90 hover:border-amber-300 hover:shadow-sm p-4 sm:px-5 transition-all group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="h-10 w-10 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
                <Bookmark className="h-5 w-5 text-amber-600" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 group-hover:text-amber-900 truncate">
                  我的收藏清單
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  已收藏 {favCount} 份考卷
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-amber-600 shrink-0" />
          </Link>

          <Link
            href="/collections?tab=downloads"
            className="flex items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200/90 hover:border-[#1E3A5F]/40 hover:shadow-sm p-4 sm:px-5 transition-all group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="h-10 w-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
                <Download className="h-5 w-5 text-[#1E3A5F]" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 group-hover:text-[#1E3A5F] truncate">
                  個人下載紀錄
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  共下載過 {downloadCount} 次
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#1E3A5F] shrink-0" />
          </Link>

          {/* 投稿考古題：一般使用者透過 Google 表單投稿，由網站製作者審核後統一上傳 */}
          <a
            href={config.uploadFormUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200/90 hover:border-amber-300 hover:shadow-sm p-4 sm:px-5 transition-all group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="h-10 w-10 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
                <FileUp className="h-5 w-5 text-amber-600" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 group-hover:text-amber-900 truncate">
                  投稿考古題
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  透過 Google 表單提供，經網站製作者審核後上傳
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-amber-600 shrink-0" />
          </a>

          {isAuthor && (
            <Link
              href="/upload"
              className="flex items-center justify-between gap-3 bg-amber-50 rounded-2xl border border-amber-200/90 hover:border-amber-300 hover:shadow-sm p-4 sm:px-5 transition-all group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-10 w-10 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center shrink-0">
                  <ShieldCheck className="h-5 w-5 text-amber-700" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 group-hover:text-amber-900 truncate">
                    上傳考古題（網站製作者專用）
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    審核 Google 表單投稿後在此上傳
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-amber-600 shrink-0" />
            </Link>
          )}
        </div>
      </section>

      {/* Common Subject Categories */}
      <section>
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="text-base font-bold text-slate-900">常用科目分類</h2>
          <Link
            href="/exams"
            className="text-xs font-medium text-slate-500 hover:text-[#1E3A5F] inline-flex items-center gap-1"
          >
            瀏覽全部科目
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {subjectsWithCounts.map((subject) => {
            const c = getSubjectColor(subject.color);
            return (
              <Link
                key={subject.id}
                href={`/exams?subjectId=${subject.id}`}
                className="flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl bg-white border border-slate-200/90 hover:border-slate-300 hover:shadow-sm transition-all min-w-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${c.dot}`} />
                  <span className="text-sm font-semibold text-slate-800 truncate">
                    {subject.name}
                  </span>
                </div>
                <span className="text-xs font-medium text-slate-400 tabular-nums shrink-0">
                  {subject.examCount}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Latest Uploaded Exams */}
      <section>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-500" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              最新上傳考古題
            </h2>
          </div>
          <Link
            href="/exams?sort=newest"
            className="text-xs sm:text-sm font-medium text-[#1E3A5F] hover:underline inline-flex items-center gap-1"
          >
            查看全部
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {latestResult.items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            目前尚未上傳任何公開考古題。
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {latestResult.items.map((exam) => (
              <ExamCard key={exam.id} exam={exam} />
            ))}
          </div>
        )}
      </section>

      {/* Popular & Recently Updated */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Popular */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-rose-500" />
              <h2 className="text-base font-bold text-slate-900">熱門考古題</h2>
            </div>
            <Link
              href="/exams?sort=popular"
              className="text-xs font-medium text-slate-500 hover:text-[#1E3A5F]"
            >
              更多熱門 →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {popularResult.items.map((exam, idx) => {
              const c = getSubjectColor(exam.subject.color);
              return (
                <Link
                  key={exam.id}
                  href={`/exams/${exam.id}`}
                  className="flex items-center gap-3.5 py-3 first:pt-1 last:pb-1 group"
                >
                  <span
                    className={`h-7 w-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 tabular-nums ${
                      idx < 3
                        ? "bg-[#1E3A5F] text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 group-hover:text-[#1E3A5F] truncate">
                      {exam.title}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500">
                      <span className={`inline-flex items-center gap-1`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />
                        {exam.subject.name}
                      </span>
                      <span>•</span>
                      <span>{exam.grade.name}</span>
                      <span>•</span>
                      <span className="tabular-nums">{exam.academicYear}學年</span>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 tabular-nums shrink-0">
                    <Download className="h-3.5 w-3.5 text-slate-400" />
                    {exam.downloadCount}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Recently Updated */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-[#1E3A5F]" />
              <h2 className="text-base font-bold text-slate-900">最近更新考卷</h2>
            </div>
            <Link
              href="/exams?sort=updated"
              className="text-xs font-medium text-slate-500 hover:text-[#1E3A5F]"
            >
              更多更新 →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {updatedResult.items.map((exam) => (
              <Link
                key={exam.id}
                href={`/exams/${exam.id}`}
                className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1 group"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="h-8 w-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                    <FileText className="h-4 w-4 text-slate-500" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 group-hover:text-[#1E3A5F] truncate">
                      {exam.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {exam.grade.name}・{exam.subject.name}・{exam.category.name}
                      {exam.hasAnswer ? "・含答案" : ""}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-slate-400 tabular-nums shrink-0">
                  {formatDate(exam.updatedAt)}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
