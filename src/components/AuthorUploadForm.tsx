"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, ExternalLink, Loader2, UploadCloud } from "lucide-react";
import type { BrowserTaxonomies } from "./ExamBrowser";

/**
 * 網站製作者專用簡易上傳表單（沒有後台、沒有管理選單）：
 * 僅在 /upload 頁面使用，且頁面本身只允許 AUTHOR_EMAIL 存取。
 */
export function AuthorUploadForm({
  taxonomies,
  authorEmail,
  uploadFormUrl,
}: {
  taxonomies: BrowserTaxonomies;
  authorEmail: string;
  uploadFormUrl: string;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [gradeId, setGradeId] = useState(String(taxonomies.grades[0]?.id || ""));
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState(String(taxonomies.subjects[0]?.id || ""));
  const [categoryId, setCategoryId] = useState(String(taxonomies.categories[0]?.id || ""));
  const [academicYear, setAcademicYear] = useState(
    String(taxonomies.academicYears[0]?.year || 113)
  );
  const [semester, setSemester] = useState("上學期");
  const [isVisible, setIsVisible] = useState(true);
  const [questionFile, setQuestionFile] = useState<File | null>(null);
  const [answerFile, setAnswerFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);

  const filteredClasses = useMemo(
    () => taxonomies.classes.filter((c) => String(c.gradeId) === gradeId),
    [taxonomies.classes, gradeId]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessId(null);
    if (!questionFile) {
      setError("請選擇題目卷 PDF 檔案");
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
      fd.set("questionFile", questionFile);
      if (answerFile) fd.set("answerFile", answerFile);

      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { exam?: { id: string }; error?: string };
      if (!res.ok || !data.exam?.id) {
        setError(data.error || "上傳失敗，請稍後再試。");
        return;
      }
      setSuccessId(data.exam.id);
      setTitle("");
      setDescription("");
      setQuestionFile(null);
      setAnswerFile(null);
    } catch {
      setError("連線錯誤，上傳失敗。");
    } finally {
      setSaving(false);
    }
  }

  const inputCls =
    "w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15 text-sm text-slate-900 outline-none transition";
  const labelCls = "block text-xs font-medium text-slate-700 mb-1.5";

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">上傳考古題（網站製作者專用）</h1>
        <p className="text-sm text-slate-500 mt-1">
          此頁未列入網站選單，僅供網站製作者（{authorEmail}）上傳考卷；一般使用者投稿請使用{" "}
          <a
            href={uploadFormUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1E3A5F] underline underline-offset-2 inline-flex items-center gap-0.5"
          >
            Google 表單投稿
            <ExternalLink className="h-3 w-3" />
          </a>
          。
        </p>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {successId && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            已成功上傳！可前往{" "}
            <Link href={`/exams/${successId}`} className="underline underline-offset-2 font-medium">
              查看這份考古題
            </Link>
            。
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
        <div>
          <label htmlFor="up-title" className={labelCls}>考卷名稱 *</label>
          <input id="up-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例如：113學年度 高二上 第一次段考 數學A 試題卷" className={inputCls} />
        </div>
        <div>
          <label htmlFor="up-desc" className={labelCls}>考卷說明（選填）</label>
          <textarea id="up-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="考試範圍、注意事項等" className={inputCls} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="up-grade" className={labelCls}>年級 *</label>
            <select id="up-grade" required value={gradeId} onChange={(e) => { setGradeId(e.target.value); setClassId(""); }} className={inputCls}>
              {taxonomies.grades.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="up-class" className={labelCls}>班級（選填）</label>
            <select id="up-class" value={classId} onChange={(e) => setClassId(e.target.value)} className={inputCls}>
              <option value="">不指定</option>
              {filteredClasses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="up-subject" className={labelCls}>科目 *</label>
            <select id="up-subject" required value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={inputCls}>
              {taxonomies.subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="up-category" className={labelCls}>考試類型 *</label>
            <select id="up-category" required value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputCls}>
              {taxonomies.categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="up-year" className={labelCls}>學年度 *</label>
            <input id="up-year" required type="number" min={80} max={250} value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="up-semester" className={labelCls}>學期 *</label>
            <select id="up-semester" required value={semester} onChange={(e) => setSemester(e.target.value)} className={inputCls}>
              {["上學期", "下學期", "全學年"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="up-qfile" className={labelCls}>題目卷 PDF *</label>
            <input id="up-qfile" type="file" accept="application/pdf,.pdf" required onChange={(e) => setQuestionFile(e.target.files?.[0] || null)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="up-afile" className={labelCls}>答案卷 PDF（選填）</label>
            <input id="up-afile" type="file" accept="application/pdf,.pdf" onChange={(e) => setAnswerFile(e.target.files?.[0] || null)} className={inputCls} />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input type="checkbox" checked={isVisible} onChange={(e) => setIsVisible(e.target.checked)} className="h-4 w-4 accent-[#1E3A5F]" />
          立即公開顯示於題庫
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
          {saving ? "上傳中..." : "確認上傳"}
        </button>
      </form>
    </div>
  );
}
