"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSearch,
  Filter,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { ExamListItem } from "@/lib/queries";
import { formatDate, getSubjectColor } from "@/lib/format";
import { ExamCard, FavoriteButton } from "./ExamCard";

export type BrowserTaxonomies = {
  grades: { id: number; name: string; level: string }[];
  classes: { id: number; gradeId: number; name: string; gradeName: string }[];
  subjects: { id: number; name: string; color: string }[];
  categories: { id: number; name: string }[];
  academicYears: { id: number; year: number; semester: string; label: string }[];
};

export type BrowserFilters = {
  q: string;
  gradeId: string;
  classId: string;
  subjectId: string;
  categoryId: string;
  academicYear: string;
  semester: string;
  hasAnswer: boolean;
  sort: string;
  page: number;
};

export function ExamBrowser({
  taxonomies,
  filters,
  items,
  total,
  totalPages,
}: {
  taxonomies: BrowserTaxonomies;
  filters: BrowserFilters;
  items: ExamListItem[];
  total: number;
  totalPages: number;
}) {
  const router = useRouter();
  const [keyword, setKeyword] = useState(filters.q);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const distinctYears = useMemo(() => {
    const set = new Set<number>(taxonomies.academicYears.map((y) => y.year));
    items.forEach((e) => set.add(e.academicYear));
    return Array.from(set).sort((a, b) => b - a);
  }, [taxonomies.academicYears, items]);

  const distinctSemesters = ["上學期", "下學期", "全學年", "暑期"];

  const availableClasses = useMemo(() => {
    if (!filters.gradeId) return taxonomies.classes;
    return taxonomies.classes.filter(
      (c) => String(c.gradeId) === filters.gradeId
    );
  }, [taxonomies.classes, filters.gradeId]);

  function navigateWith(patch: Partial<BrowserFilters>) {
    const merged: BrowserFilters = {
      ...filters,
      ...patch,
    };
    // Reset to page 1 if any filter/sort changed without specifying page
    if (patch.page === undefined) {
      merged.page = 1;
    }
    // Clear classId if grade changed and class doesn't match
    if (patch.gradeId !== undefined && patch.gradeId !== filters.gradeId) {
      merged.classId = "";
    }
    const sp = new URLSearchParams();
    if (merged.q.trim()) sp.set("q", merged.q.trim());
    if (merged.gradeId) sp.set("gradeId", merged.gradeId);
    if (merged.classId) sp.set("classId", merged.classId);
    if (merged.subjectId) sp.set("subjectId", merged.subjectId);
    if (merged.categoryId) sp.set("categoryId", merged.categoryId);
    if (merged.academicYear) sp.set("academicYear", merged.academicYear);
    if (merged.semester) sp.set("semester", merged.semester);
    if (merged.hasAnswer) sp.set("hasAnswer", "true");
    if (merged.sort && merged.sort !== "newest") sp.set("sort", merged.sort);
    if (merged.page > 1) sp.set("page", String(merged.page));
    const qs = sp.toString();
    router.push(qs ? `/exams?${qs}` : "/exams");
    setMobileFilterOpen(false);
  }

  function clearAll() {
    setKeyword("");
    router.push("/exams");
    setMobileFilterOpen(false);
  }

  const activeChips: { label: string; onRemove: () => void }[] = [];
  if (filters.q) {
    activeChips.push({
      label: `關鍵字：${filters.q}`,
      onRemove: () => {
        setKeyword("");
        navigateWith({ q: "" });
      },
    });
  }
  if (filters.gradeId) {
    const g = taxonomies.grades.find((x) => String(x.id) === filters.gradeId);
    if (g)
      activeChips.push({
        label: `年級：${g.name}`,
        onRemove: () => navigateWith({ gradeId: "", classId: "" }),
      });
  }
  if (filters.classId) {
    const c = taxonomies.classes.find((x) => String(x.id) === filters.classId);
    if (c)
      activeChips.push({
        label: `班級：${c.name}`,
        onRemove: () => navigateWith({ classId: "" }),
      });
  }
  if (filters.subjectId) {
    const s = taxonomies.subjects.find(
      (x) => String(x.id) === filters.subjectId
    );
    if (s)
      activeChips.push({
        label: `科目：${s.name}`,
        onRemove: () => navigateWith({ subjectId: "" }),
      });
  }
  if (filters.categoryId) {
    const cat = taxonomies.categories.find(
      (x) => String(x.id) === filters.categoryId
    );
    if (cat)
      activeChips.push({
        label: `類型：${cat.name}`,
        onRemove: () => navigateWith({ categoryId: "" }),
      });
  }
  if (filters.academicYear) {
    activeChips.push({
      label: `${filters.academicYear}學年度`,
      onRemove: () => navigateWith({ academicYear: "" }),
    });
  }
  if (filters.semester) {
    activeChips.push({
      label: filters.semester,
      onRemove: () => navigateWith({ semester: "" }),
    });
  }
  if (filters.hasAnswer) {
    activeChips.push({
      label: "僅含答案卷",
      onRemove: () => navigateWith({ hasAnswer: false }),
    });
  }

  const filterFields = (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
          年級
        </label>
        <select
          value={filters.gradeId}
          onChange={(e) => navigateWith({ gradeId: e.target.value })}
          className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15 outline-none"
        >
          <option value="">全部年級</option>
          {taxonomies.grades.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}（{g.level}）
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
          班級（選填）
        </label>
        <select
          value={filters.classId}
          onChange={(e) => navigateWith({ classId: e.target.value })}
          className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15 outline-none"
        >
          <option value="">不限班級</option>
          {availableClasses.map((c) => (
            <option key={c.id} value={c.id}>
              {filters.gradeId ? c.name : `${c.gradeName} ${c.name}`}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
          科目
        </label>
        <select
          value={filters.subjectId}
          onChange={(e) => navigateWith({ subjectId: e.target.value })}
          className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15 outline-none"
        >
          <option value="">全部科目</option>
          {taxonomies.subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
          考試類型
        </label>
        <select
          value={filters.categoryId}
          onChange={(e) => navigateWith({ categoryId: e.target.value })}
          className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15 outline-none"
        >
          <option value="">全部考試類型</option>
          {taxonomies.categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            學年度
          </label>
          <select
            value={filters.academicYear}
            onChange={(e) => navigateWith({ academicYear: e.target.value })}
            className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-[#1E3A5F] outline-none tabular-nums"
          >
            <option value="">全部</option>
            {distinctYears.map((y) => (
              <option key={y} value={y}>
                {y} 學年
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            學期
          </label>
          <select
            value={filters.semester}
            onChange={(e) => navigateWith({ semester: e.target.value })}
            className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-[#1E3A5F] outline-none"
          >
            <option value="">全部</option>
            {distinctSemesters.map((sem) => (
              <option key={sem} value={sem}>
                {sem}
              </option>
            ))}
          </select>
        </div>
      </div>

      <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-slate-100/70 transition-colors">
        <span className="text-sm font-medium text-slate-800">僅顯示附答案卷</span>
        <input
          type="checkbox"
          checked={filters.hasAnswer}
          onChange={(e) => navigateWith({ hasAnswer: e.target.checked })}
          className="h-4 w-4 rounded border-slate-300 text-[#1E3A5F] focus:ring-[#1E3A5F]"
        />
      </label>

      {activeChips.length > 0 && (
        <button
          type="button"
          onClick={clearAll}
          className="w-full inline-flex items-center justify-center gap-1.5 h-10 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          清除所有篩選
        </button>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Page Title & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            考古題搜尋與分類
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            可依年級、班級、科目、考試類型、學年度與答案狀態交叉篩選。
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigateWith({ q: keyword });
          }}
          className="flex items-center gap-2 w-full md:w-[400px]"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="輸入關鍵字（例：數學、113、段考）"
              className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15 outline-none"
            />
          </div>
          <button
            type="submit"
            className="h-10 px-4 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-medium cursor-pointer shrink-0"
          >
            搜尋
          </button>
        </form>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-68 shrink-0 sticky top-22 bg-white rounded-2xl border border-slate-200/90 p-5">
          <div className="flex items-center gap-2 pb-3 mb-4 border-b border-slate-100">
            <SlidersHorizontal className="h-4 w-4 text-[#1E3A5F]" />
            <h2 className="text-sm font-bold text-slate-900">篩選條件</h2>
            {activeChips.length > 0 && (
              <span className="ml-auto px-2 py-0.5 rounded-full bg-[#1E3A5F] text-white text-[11px] font-semibold tabular-nums">
                {activeChips.length}
              </span>
            )}
          </div>
          {filterFields}
        </aside>

        {/* Results Area */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200/90 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileFilterOpen(true)}
                className="lg:hidden inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Filter className="h-3.5 w-3.5" />
                篩選
                {activeChips.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#1E3A5F] text-white text-[10px]">
                    {activeChips.length}
                  </span>
                )}
              </button>
              <p className="text-sm text-slate-600 tabular-nums">
                共找到 <strong className="text-slate-900">{total}</strong>{" "}
                份考古題
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="排序方式"
                value={filters.sort}
                onChange={(e) => navigateWith({ sort: e.target.value })}
                className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-700 focus:border-[#1E3A5F] outline-none"
              >
                <option value="newest">最新上傳優先</option>
                <option value="updated">最近更新優先</option>
                <option value="popular">下載次數最多</option>
                <option value="year_desc">學年度由新到舊</option>
                <option value="year_asc">學年度由舊到新</option>
              </select>

              <div className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  title="卡片檢視"
                  className={`h-8 w-8 inline-flex items-center justify-center rounded-md cursor-pointer ${
                    viewMode === "grid"
                      ? "bg-white text-[#1E3A5F] shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  title="列表檢視"
                  className={`h-8 w-8 inline-flex items-center justify-center rounded-md cursor-pointer ${
                    viewMode === "table"
                      ? "bg-white text-[#1E3A5F] shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Active Filter Chips */}
          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {activeChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 hover:border-slate-300 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  <span>{chip.label}</span>
                  <X className="h-3 w-3 text-slate-400" />
                </button>
              ))}
              <button
                type="button"
                onClick={clearAll}
                className="text-xs font-medium text-[#1E3A5F] hover:underline px-1 cursor-pointer"
              >
                清除全部
              </button>
            </div>
          )}

          {/* Empty State */}
          {items.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/90 py-16 px-6 text-center">
              <div className="h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-3">
                <FileSearch className="h-6 w-6 text-slate-400" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-1">
                找不到符合條件的考古題
              </h3>
              <p className="text-sm text-slate-500 mb-5">
                建議放寬篩選條件或更換搜尋關鍵字後再試。
              </p>
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#152A45] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                清除篩選條件
              </button>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {items.map((exam) => (
                <ExamCard key={exam.id} exam={exam} />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/90 overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">考卷標題</th>
                    <th className="py-3 px-3">科目</th>
                    <th className="py-3 px-3">年級</th>
                    <th className="py-3 px-3">學年度</th>
                    <th className="py-3 px-3">考試類型</th>
                    <th className="py-3 px-3">答案狀態</th>
                    <th className="py-3 px-3">上傳日期</th>
                    <th className="py-3 px-3 text-right">下載</th>
                    <th className="py-3 px-3 text-center">收藏</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {items.map((exam) => {
                    const c = getSubjectColor(exam.subject.color);
                    return (
                      <tr
                        key={exam.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3 px-4 max-w-[280px]">
                          <Link
                            href={`/exams/${exam.id}`}
                            className="font-medium text-slate-900 hover:text-[#1E3A5F] line-clamp-1"
                          >
                            {exam.title}
                          </Link>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium border ${c.badge}`}
                          >
                            {exam.subject.name}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-700 text-xs">
                          {exam.grade.name}
                          {exam.schoolClass ? ` ${exam.schoolClass.name}` : ""}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-600 text-xs tabular-nums">
                          {exam.academicYear} {exam.semester}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-600 text-xs">
                          {exam.category.name}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {exam.hasAnswer ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200/80">
                              <CheckCircle2 className="h-3 w-3 text-amber-600" />
                              含答案
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">僅題目</span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-500 text-xs tabular-nums">
                          {formatDate(exam.createdAt)}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-right text-slate-600 text-xs tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Download className="h-3 w-3 text-slate-400" />
                            {exam.downloadCount}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <FavoriteButton
                            examId={exam.id}
                            initialFavorited={exam.isFavorited}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-slate-500 tabular-nums">
                第 {filters.page} / {totalPages} 頁
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={filters.page <= 1}
                  onClick={() => navigateWith({ page: filters.page - 1 })}
                  className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" />
                  上一頁
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(
                    (p) =>
                      p === 1 ||
                      p === totalPages ||
                      Math.abs(p - filters.page) <= 1
                  )
                  .map((p, idx, arr) => {
                    const prev = arr[idx - 1];
                    const showEllipsis = prev && p - prev > 1;
                    return (
                      <React.Fragment key={p}>
                        {showEllipsis && (
                          <span className="px-1 text-slate-400 text-xs">…</span>
                        )}
                        <button
                          type="button"
                          onClick={() => navigateWith({ page: p })}
                          className={`h-9 min-w-[36px] px-2 rounded-lg text-xs font-semibold tabular-nums cursor-pointer ${
                            p === filters.page
                              ? "bg-[#1E3A5F] text-white"
                              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {p}
                        </button>
                      </React.Fragment>
                    );
                  })}
                <button
                  type="button"
                  disabled={filters.page >= totalPages}
                  onClick={() => navigateWith({ page: filters.page + 1 })}
                  className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  下一頁
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileFilterOpen(false)}
          />
          <div className="relative z-10 w-80 max-w-[85vw] bg-white h-full shadow-2xl p-5 overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#1E3A5F]" />
                <h2 className="text-sm font-bold text-slate-900">篩選條件</h2>
              </div>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="h-8 w-8 rounded-lg inline-flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                aria-label="關閉篩選"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {filterFields}
          </div>
        </div>
      )}
    </div>
  );
}
