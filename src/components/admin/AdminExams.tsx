"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileUp,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { ExamListItem } from "@/lib/queries";
import { formatDate, formatFileSize, getSubjectColor } from "@/lib/format";
import type { BrowserTaxonomies } from "../ExamBrowser";

type BatchRow = {
  id: string;
  file: File;
  answerFile: File | null;
  title: string;
  gradeId: string;
  subjectId: string;
  categoryId: string;
  academicYear: string;
  semester: string;
  isVisible: boolean;
};

export function AdminExams({
  taxonomies,
  initialEditId,
  notify,
}: {
  taxonomies: BrowserTaxonomies;
  initialEditId?: string;
  notify: (msg: string, tone?: "ok" | "err") => void;
}) {
  const [items, setItems] = useState<ExamListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [visibility, setVisibility] = useState<"all" | "visible" | "hidden">(
    "all"
  );

  // Single create/edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExamListItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [gradeId, setGradeId] = useState(String(taxonomies.grades[0]?.id || ""));
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState(
    String(taxonomies.subjects[0]?.id || "")
  );
  const [categoryId, setCategoryId] = useState(
    String(taxonomies.categories[0]?.id || "")
  );
  const [academicYear, setAcademicYear] = useState(
    String(taxonomies.academicYears[0]?.year || 113)
  );
  const [semester, setSemester] = useState("上學期");
  const [isVisible, setIsVisible] = useState(true);
  const [questionFile, setQuestionFile] = useState<File | null>(null);
  const [answerFile, setAnswerFile] = useState<File | null>(null);
  const [removeAnswer, setRemoveAnswer] = useState(false);

  // Batch upload modal
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchRows, setBatchRows] = useState<BatchRow[]>([]);
  const [batchUploading, setBatchUploading] = useState(false);
  const [defGrade, setDefGrade] = useState(
    String(taxonomies.grades[0]?.id || "")
  );
  const [defSubject, setDefSubject] = useState(
    String(taxonomies.subjects[0]?.id || "")
  );
  const [defCategory, setDefCategory] = useState(
    String(taxonomies.categories[0]?.id || "")
  );
  const [defYear, setDefYear] = useState(
    String(taxonomies.academicYears[0]?.year || 113)
  );
  const [defSemester, setDefSemester] = useState("上學期");

  const load = useCallback(
    async (targetPage = page, search = q, vis = visibility) => {
      setLoading(true);
      try {
        const sp = new URLSearchParams();
        sp.set("page", String(targetPage));
        sp.set("pageSize", "15");
        sp.set("visibility", vis);
        if (search.trim()) sp.set("q", search.trim());
        const res = await fetch(`/api/admin/exams?${sp.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as {
            items: ExamListItem[];
            total: number;
            page: number;
            totalPages: number;
          };
          setItems(data.items);
          setTotal(data.total);
          setPage(data.page);
          setTotalPages(data.totalPages);
        }
      } finally {
        setLoading(false);
      }
    },
    [page, q, visibility]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load(1, q, visibility);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibility]);

  const openCreate = () => {
    setEditing(null);
    setTitle("");
    setDescription("");
    setGradeId(String(taxonomies.grades[0]?.id || ""));
    setClassId("");
    setSubjectId(String(taxonomies.subjects[0]?.id || ""));
    setCategoryId(String(taxonomies.categories[0]?.id || ""));
    setAcademicYear(String(taxonomies.academicYears[0]?.year || 113));
    setSemester("上學期");
    setIsVisible(true);
    setQuestionFile(null);
    setAnswerFile(null);
    setRemoveAnswer(false);
    setModalOpen(true);
  };

  const openEdit = useCallback((exam: ExamListItem) => {
    setEditing(exam);
    setTitle(exam.title);
    setDescription(exam.description || "");
    setGradeId(String(exam.grade.id));
    setClassId(exam.schoolClass ? String(exam.schoolClass.id) : "");
    setSubjectId(String(exam.subject.id));
    setCategoryId(String(exam.category.id));
    setAcademicYear(String(exam.academicYear));
    setSemester(exam.semester);
    setIsVisible(exam.isVisible);
    setQuestionFile(null);
    setAnswerFile(null);
    setRemoveAnswer(false);
    setModalOpen(true);
  }, []);

  // Auto-open editor if navigated with ?edit=<id>
  useEffect(() => {
    if (!initialEditId) return;
    fetch(`/api/exams/${initialEditId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { exam?: ExamListItem } | null) => {
        if (d?.exam) openEdit(d.exam);
      })
      .catch(() => undefined);
  }, [initialEditId, openEdit]);

  const filteredClasses = useMemo(
    () => taxonomies.classes.filter((c) => String(c.gradeId) === gradeId),
    [taxonomies.classes, gradeId]
  );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing && !questionFile) {
      notify("請選擇題目卷 PDF 檔案", "err");
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("title", title.trim());
      fd.set("description", description.trim());
      fd.set("gradeId", gradeId);
      fd.set("classId", classId);
      fd.set("subjectId", subjectId);
      fd.set("categoryId", categoryId);
      fd.set("academicYear", academicYear);
      fd.set("semester", semester);
      fd.set("isVisible", String(isVisible));
      if (questionFile) fd.set("questionFile", questionFile);
      if (answerFile) fd.set("answerFile", answerFile);
      if (editing && removeAnswer) fd.set("removeAnswer", "true");

      const url = editing
        ? `/api/admin/exams/${editing.id}`
        : "/api/admin/exams";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        body: fd,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(data.error || "儲存失敗", "err");
        return;
      }
      setModalOpen(false);
      notify(editing ? "已更新考古題資料" : "已成功新增並上傳考古題");
      load(editing ? page : 1, q, visibility);
    } finally {
      setSaving(false);
    }
  }

  async function toggleVisibility(exam: ExamListItem) {
    const next = !exam.isVisible;
    const res = await fetch(`/api/admin/exams/${exam.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isVisible: next }),
    });
    if (!res.ok) {
      notify("切換顯示狀態失敗", "err");
      return;
    }
    setItems((prev) =>
      prev.map((x) => (x.id === exam.id ? { ...x, isVisible: next } : x))
    );
    notify(next ? "已設為公開顯示" : "已設為隱藏");
  }

  async function handleDelete(exam: ExamListItem) {
    if (
      !window.confirm(
        `確定要永久刪除「${exam.title}」及其 PDF 檔案嗎？此操作無法復原。`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/exams/${exam.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      notify("刪除失敗", "err");
      return;
    }
    notify("已刪除考古題與相關 PDF 檔案");
    load(page, q, visibility);
  }

  function addBatchFiles(fileList: FileList | null) {
    if (!fileList) return;
    const added: BatchRow[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      if (!f.name.toLowerCase().endsWith(".pdf")) continue;
      added.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file: f,
        answerFile: null,
        title: f.name.replace(/\.pdf$/i, ""),
        gradeId: defGrade,
        subjectId: defSubject,
        categoryId: defCategory,
        academicYear: defYear,
        semester: defSemester,
        isVisible: true,
      });
    }
    if (added.length === 0) {
      notify("請選擇 PDF 檔案", "err");
      return;
    }
    setBatchRows((prev) => [...prev, ...added].slice(0, 30));
  }

  function applyDefaultsToAll() {
    setBatchRows((prev) =>
      prev.map((r) => ({
        ...r,
        gradeId: defGrade,
        subjectId: defSubject,
        categoryId: defCategory,
        academicYear: defYear,
        semester: defSemester,
      }))
    );
    notify("已將預設分類套用至所有待上傳項目");
  }

  async function submitBatch() {
    if (batchRows.length === 0) return;
    setBatchUploading(true);
    try {
      const fd = new FormData();
      const manifest = batchRows.map((r) => ({
        title: r.title.trim() || r.file.name.replace(/\.pdf$/i, ""),
        gradeId: Number(r.gradeId),
        subjectId: Number(r.subjectId),
        categoryId: Number(r.categoryId),
        academicYear: Number(r.academicYear),
        semester: r.semester,
        isVisible: r.isVisible,
      }));
      fd.set("manifest", JSON.stringify(manifest));
      batchRows.forEach((r, idx) => {
        fd.set(`file_${idx}`, r.file);
        if (r.answerFile) fd.set(`answer_${idx}`, r.answerFile);
      });

      const res = await fetch("/api/admin/exams/batch", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as {
        succeeded?: number;
        failed?: number;
        error?: string;
      };
      if (!res.ok) {
        notify(data.error || "批次上傳失敗", "err");
        return;
      }
      notify(
        `批次上傳完成：成功 ${data.succeeded ?? 0} 份${data.failed ? `，失敗 ${data.failed} 份` : ""}`
      );
      setBatchRows([]);
      setBatchOpen(false);
      load(1, q, visibility);
    } finally {
      setBatchUploading(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              load(1, q, visibility);
            }}
            className="flex items-center gap-2 flex-1 max-w-sm"
          >
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="搜尋考卷標題、科目、年級..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <button
              type="submit"
              className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium cursor-pointer"
            >
              搜尋
            </button>
          </form>

          <select
            value={visibility}
            onChange={(e) =>
              setVisibility(e.target.value as "all" | "visible" | "hidden")
            }
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 outline-none"
          >
            <option value="all">全部狀態（{total}）</option>
            <option value="visible">僅顯示公開</option>
            <option value="hidden">僅顯示隱藏</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setBatchOpen(true)}
            className="h-10 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Layers className="h-4 w-4 text-slate-600" />
            批次上傳
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="h-10 px-4 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            新增考古題
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-x-auto">
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#1E3A5F]" />
          </div>
        ) : items.length === 0 ? (
          <div className="py-14 text-center text-sm text-slate-500">
            沒有符合條件的考古題資料。
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">考卷名稱</th>
                <th className="py-3 px-3">分類資訊</th>
                <th className="py-3 px-3">答案卷</th>
                <th className="py-3 px-3">頁數／大小</th>
                <th className="py-3 px-3">狀態</th>
                <th className="py-3 px-3">上傳日期</th>
                <th className="py-3 px-3 text-right">下載</th>
                <th className="py-3 px-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {items.map((exam) => {
                const c = getSubjectColor(exam.subject.color);
                return (
                  <tr key={exam.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 max-w-[300px]">
                      <p className="font-semibold text-slate-900 line-clamp-1">
                        {exam.title}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {exam.academicYear}學年度 {exam.semester}・
                        {exam.category.name}
                      </p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium border mr-1.5 ${c.badge}`}
                      >
                        {exam.subject.name}
                      </span>
                      <span className="text-xs text-slate-600">
                        {exam.grade.name}
                        {exam.schoolClass ? ` ${exam.schoolClass.name}` : ""}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {exam.hasAnswer ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-xs font-medium">
                          <CheckCircle2 className="h-3 w-3 text-amber-600" />
                          有
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">無</span>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                      {exam.pageCount} 頁・{formatFileSize(exam.questionFileSize)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleVisibility(exam)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                          exam.isVisible
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                            : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                        }`}
                      >
                        {exam.isVisible ? (
                          <>
                            <Eye className="h-3 w-3" />
                            公開中
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" />
                            已隱藏
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                      {formatDate(exam.createdAt)}
                    </td>
                    <td className="py-3 px-3 text-right text-xs font-semibold text-slate-700 tabular-nums">
                      {exam.downloadCount}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/exams/${exam.id}`}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="預覽"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEdit(exam)}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                          title="編輯"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(exam)}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="刪除"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            第 {page} / {totalPages} 頁（共 {total} 筆）
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => load(page - 1, q, visibility)}
              className="h-8 px-3 rounded-lg border border-slate-200 bg-white disabled:opacity-40 cursor-pointer"
            >
              上一頁
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => load(page + 1, q, visibility)}
              className="h-8 px-3 rounded-lg border border-slate-200 bg-white disabled:opacity-40 cursor-pointer"
            >
              下一頁
            </button>
          </div>
        </div>
      )}

      {/* Single Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
            onClick={() => !saving && setModalOpen(false)}
          />
          <form
            onSubmit={handleSave}
            className="relative z-10 w-full max-w-xl max-h-[90vh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? "編輯考古題資料" : "新增考古題並上傳 PDF"}
              </h3>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                className="h-8 w-8 rounded-lg inline-flex items-center justify-center hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  考卷名稱 *
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例如：113學年度 高二上 第一次段考 數學A 試題卷"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    年級 *
                  </label>
                  <select
                    required
                    value={gradeId}
                    onChange={(e) => {
                      setGradeId(e.target.value);
                      setClassId("");
                    }}
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white outline-none"
                  >
                    {taxonomies.grades.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    班級（選填）
                  </label>
                  <select
                    value={classId}
                    onChange={(e) => setClassId(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white outline-none"
                  >
                    <option value="">不限班級</option>
                    {filteredClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    科目 *
                  </label>
                  <select
                    required
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white outline-none"
                  >
                    {taxonomies.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    考試類型 *
                  </label>
                  <select
                    required
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white outline-none"
                  >
                    {taxonomies.categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    學年度 *
                  </label>
                  <input
                    type="number"
                    required
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    學期 *
                  </label>
                  <select
                    required
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white outline-none"
                  >
                    <option value="上學期">上學期</option>
                    <option value="下學期">下學期</option>
                    <option value="全學年">全學年</option>
                    <option value="暑期">暑期</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  考試範圍／備註說明（選填）
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="例如：範圍為第三冊第一章至第二章..."
                  className="w-full p-3 rounded-xl border border-slate-200 outline-none focus:border-[#1E3A5F] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5">
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    題目卷 PDF {editing ? "（留空則不更換）" : "*"}
                  </label>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) =>
                      setQuestionFile(e.target.files?.[0] || null)
                    }
                    className="block w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#1E3A5F] file:text-white hover:file:bg-[#152A45] cursor-pointer"
                  />
                  {questionFile ? (
                    <p className="text-[11px] text-emerald-700 mt-1.5 truncate">
                      已選擇：{questionFile.name}（
                      {formatFileSize(questionFile.size)}）
                    </p>
                  ) : editing ? (
                    <p className="text-[11px] text-slate-500 mt-1.5 truncate">
                      目前：{editing.questionFileName}
                    </p>
                  ) : null}
                </div>

                <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/40 p-3.5">
                  <label className="block text-xs font-semibold text-amber-900 mb-1">
                    答案卷 PDF（選填）
                  </label>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => {
                      setAnswerFile(e.target.files?.[0] || null);
                      setRemoveAnswer(false);
                    }}
                    className="block w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-amber-600 file:text-white hover:file:bg-amber-700 cursor-pointer"
                  />
                  {answerFile ? (
                    <p className="text-[11px] text-emerald-700 mt-1.5 truncate">
                      已選擇：{answerFile.name}
                    </p>
                  ) : editing?.hasAnswer ? (
                    <label className="flex items-center gap-1.5 mt-2 text-[11px] text-rose-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={removeAnswer}
                        onChange={(e) => setRemoveAnswer(e.target.checked)}
                      />
                      移除現有答案卷
                    </label>
                  ) : null}
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isVisible}
                  onChange={(e) => setIsVisible(e.target.checked)}
                  className="h-4 w-4 rounded text-[#1E3A5F]"
                />
                <span className="text-sm font-medium text-slate-800">
                  立即公開給本校已登入師生瀏覽（取消勾選則先設為隱藏）
                </span>
              </label>
            </div>

            <div className="flex justify-end gap-2 px-5 py-3.5 bg-slate-50 border-t border-slate-100 shrink-0">
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 bg-white text-sm font-medium cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-10 px-5 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {saving
                  ? "上傳與儲存中..."
                  : editing
                    ? "儲存變更"
                    : "確認上傳"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Batch Upload Modal */}
      {batchOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
            onClick={() => !batchUploading && setBatchOpen(false)}
          />
          <div className="relative z-10 w-full max-w-4xl max-h-[90vh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  批次上傳多份考古題
                </h3>
                <p className="text-xs text-slate-500">
                  一次選取最多 30 份 PDF 題目卷，可套用共同分類並逐筆微調名稱或附加答案卷。
                </p>
              </div>
              <button
                type="button"
                disabled={batchUploading}
                onClick={() => setBatchOpen(false)}
                className="h-8 w-8 rounded-lg inline-flex items-center justify-center hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Shared Defaults */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-wrap items-end gap-2.5 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    預設年級
                  </label>
                  <select
                    value={defGrade}
                    onChange={(e) => setDefGrade(e.target.value)}
                    className="h-9 px-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {taxonomies.grades.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    預設科目
                  </label>
                  <select
                    value={defSubject}
                    onChange={(e) => setDefSubject(e.target.value)}
                    className="h-9 px-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {taxonomies.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    預設類型
                  </label>
                  <select
                    value={defCategory}
                    onChange={(e) => setDefCategory(e.target.value)}
                    className="h-9 px-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {taxonomies.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    學年度
                  </label>
                  <input
                    type="number"
                    value={defYear}
                    onChange={(e) => setDefYear(e.target.value)}
                    className="w-20 h-9 px-2 rounded-lg border border-slate-200 bg-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    學期
                  </label>
                  <select
                    value={defSemester}
                    onChange={(e) => setDefSemester(e.target.value)}
                    className="h-9 px-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="上學期">上學期</option>
                    <option value="下學期">下學期</option>
                    <option value="全學年">全學年</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={applyDefaultsToAll}
                  className="h-9 px-3 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-semibold text-slate-700 cursor-pointer"
                >
                  套用至全部列
                </button>
              </div>

              {/* Dropzone */}
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-[#1E3A5F] rounded-2xl py-6 px-4 bg-slate-50/40 cursor-pointer transition-colors">
                <FileUp className="h-7 w-7 text-[#1E3A5F] mb-2" />
                <span className="text-sm font-semibold text-slate-800">
                  點擊選取多份 PDF 題目卷
                </span>
                <span className="text-xs text-slate-500 mt-0.5">
                  系統將自動讀取頁數並儲存至受保護私有空間
                </span>
                <input
                  type="file"
                  multiple
                  accept="application/pdf,.pdf"
                  onChange={(e) => addBatchFiles(e.target.files)}
                  className="hidden"
                />
              </label>

              {/* Queue */}
              {batchRows.length > 0 && (
                <div className="space-y-2">
                  {batchRows.map((row) => (
                    <div
                      key={row.id}
                      className="flex flex-wrap items-center gap-2 p-3 rounded-xl border border-slate-200 bg-white text-xs"
                    >
                      <input
                        value={row.title}
                        onChange={(e) =>
                          setBatchRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id
                                ? { ...r, title: e.target.value }
                                : r
                            )
                          )
                        }
                        className="flex-1 min-w-[200px] h-8 px-2.5 rounded-lg border border-slate-200 font-medium"
                      />
                      <select
                        value={row.gradeId}
                        onChange={(e) =>
                          setBatchRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id
                                ? { ...r, gradeId: e.target.value }
                                : r
                            )
                          )
                        }
                        className="h-8 px-2 rounded-lg border border-slate-200 bg-white"
                      >
                        {taxonomies.grades.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={row.subjectId}
                        onChange={(e) =>
                          setBatchRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id
                                ? { ...r, subjectId: e.target.value }
                                : r
                            )
                          )
                        }
                        className="h-8 px-2 rounded-lg border border-slate-200 bg-white"
                      >
                        {taxonomies.subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <label className="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 cursor-pointer whitespace-nowrap">
                        {row.answerFile ? "✓ 已附答案" : "+ 答案卷"}
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          className="hidden"
                          onChange={(e) => {
                            const af = e.target.files?.[0] || null;
                            setBatchRows((prev) =>
                              prev.map((r) =>
                                r.id === row.id ? { ...r, answerFile: af } : r
                              )
                            );
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setBatchRows((prev) =>
                            prev.filter((r) => r.id !== row.id)
                          )
                        }
                        className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 border-t border-slate-100">
              <span className="text-xs text-slate-500 tabular-nums">
                待上傳：{batchRows.length} 份 PDF
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={batchUploading}
                  onClick={() => setBatchOpen(false)}
                  className="h-10 px-4 rounded-xl border border-slate-200 bg-white text-sm font-medium cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={batchUploading || batchRows.length === 0}
                  onClick={submitBatch}
                  className="h-10 px-5 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {batchUploading && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {batchUploading
                    ? "批次上傳中..."
                    : `開始上傳（${batchRows.length}）`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
