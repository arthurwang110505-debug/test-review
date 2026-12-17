"use client";

import React, { useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { SUBJECT_COLOR_OPTIONS, getSubjectColor } from "@/lib/format";
import type { BrowserTaxonomies } from "../ExamBrowser";

type TaxType = "grades" | "classes" | "subjects" | "categories" | "academic-years";

export function AdminTaxonomies({
  taxonomies,
  onReload,
  notify,
}: {
  taxonomies: BrowserTaxonomies;
  onReload: () => Promise<void>;
  notify: (msg: string, tone?: "ok" | "err") => void;
}) {
  const [subTab, setSubTab] = useState<TaxType>("grades");
  const [busy, setBusy] = useState(false);

  // Create fields
  const [gradeName, setGradeName] = useState("");
  const [gradeLevel, setGradeLevel] = useState("高中");
  const [className, setClassName] = useState("");
  const [classGradeId, setClassGradeId] = useState(
    String(taxonomies.grades[0]?.id || "")
  );
  const [subjectName, setSubjectName] = useState("");
  const [subjectCode, setSubjectCode] = useState("");
  const [subjectColor, setSubjectColor] = useState("indigo");
  const [categoryName, setCategoryName] = useState("");
  const [yearNum, setYearNum] = useState("114");
  const [semesterText, setSemesterText] = useState("上學期");

  // Inline editing
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editValue, setEditValue] = useState("");

  async function createItem(type: TaxType, payload: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/taxonomies/${type}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(data.error || "新增失敗", "err");
        return false;
      }
      await onReload();
      notify("已成功新增分類項目");
      return true;
    } finally {
      setBusy(false);
    }
  }

  async function renameItem(type: TaxType, id: number, name: string) {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/taxonomies/${type}/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(data.error || "更新失敗", "err");
        return;
      }
      setEditingId(null);
      await onReload();
      notify("已更新名稱");
    } finally {
      setBusy(false);
    }
  }

  async function deleteItem(type: TaxType, id: number, label: string) {
    if (!window.confirm(`確定要刪除「${label}」嗎？`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/taxonomies/${type}/${id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(data.error || "刪除失敗", "err");
        return;
      }
      await onReload();
      notify("已刪除分類項目");
    } finally {
      setBusy(false);
    }
  }

  const tabs: { key: TaxType; label: string; count: number }[] = [
    { key: "grades", label: "年級管理", count: taxonomies.grades.length },
    { key: "classes", label: "班級管理", count: taxonomies.classes.length },
    { key: "subjects", label: "科目管理", count: taxonomies.subjects.length },
    { key: "categories", label: "考試類型", count: taxonomies.categories.length },
    {
      key: "academic-years",
      label: "學年度／學期",
      count: taxonomies.academicYears.length,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setSubTab(t.key);
              setEditingId(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
              subTab === t.key
                ? "bg-[#1E3A5F] text-white border-[#1E3A5F]"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <span>{t.label}</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[11px] tabular-nums ${
                subTab === t.key
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {t.count}
            </span>
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-5">
        {/* Grades */}
        {subTab === "grades" && (
          <>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!gradeName.trim()) return;
                const ok = await createItem("grades", {
                  name: gradeName.trim(),
                  level: gradeLevel,
                  sortOrder: taxonomies.grades.length + 1,
                });
                if (ok) setGradeName("");
              }}
              className="flex flex-wrap items-end gap-2.5 pb-4 border-b border-slate-100"
            >
              <div className="flex-1 min-w-[160px]">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  年級名稱
                </label>
                <input
                  value={gradeName}
                  onChange={(e) => setGradeName(e.target.value)}
                  placeholder="例如：高一、國三、七年級"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div className="w-32">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  學部
                </label>
                <select
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white outline-none"
                >
                  <option value="國中">國中</option>
                  <option value="高中">高中</option>
                  <option value="高職">高職</option>
                  <option value="國小">國小</option>
                  <option value="其他">其他</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-10 px-4 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                新增年級
              </button>
            </form>

            <div className="divide-y divide-slate-100">
              {taxonomies.grades.map((g) => (
                <div
                  key={g.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  {editingId === g.id ? (
                    <div className="flex items-center gap-2 flex-1 max-w-xs">
                      <input
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        className="flex-1 h-9 px-2.5 rounded-lg border border-slate-300 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => renameItem("grades", g.id, editValue)}
                        className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-emerald-600 text-white cursor-pointer"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-semibold text-slate-900">
                        {g.name}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-xs">
                        {g.level}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(g.id);
                        setEditValue(g.name);
                      }}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                      title="編輯"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteItem("grades", g.id, g.name)}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="刪除"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Classes */}
        {subTab === "classes" && (
          <>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!className.trim() || !classGradeId) return;
                const ok = await createItem("classes", {
                  gradeId: Number(classGradeId),
                  name: className.trim(),
                  sortOrder: taxonomies.classes.length + 1,
                });
                if (ok) setClassName("");
              }}
              className="flex flex-wrap items-end gap-2.5 pb-4 border-b border-slate-100"
            >
              <div className="w-36">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  所屬年級
                </label>
                <select
                  value={classGradeId}
                  onChange={(e) => setClassGradeId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white outline-none"
                >
                  {taxonomies.grades.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex-1 min-w-[160px]">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  班級名稱
                </label>
                <input
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="例如：數資班、201、信班"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-10 px-4 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                新增班級
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {taxonomies.classes.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200/80 bg-slate-50/50"
                >
                  <div className="text-sm">
                    <span className="text-slate-500 mr-1.5">{c.gradeName}</span>
                    <span className="font-semibold text-slate-900">{c.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      deleteItem("classes", c.id, `${c.gradeName} ${c.name}`)
                    }
                    className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Subjects */}
        {subTab === "subjects" && (
          <>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!subjectName.trim()) return;
                const ok = await createItem("subjects", {
                  name: subjectName.trim(),
                  code: subjectCode.trim() || undefined,
                  color: subjectColor,
                  sortOrder: taxonomies.subjects.length + 1,
                });
                if (ok) {
                  setSubjectName("");
                  setSubjectCode("");
                }
              }}
              className="flex flex-wrap items-end gap-2.5 pb-4 border-b border-slate-100"
            >
              <div className="flex-1 min-w-[150px]">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  科目名稱
                </label>
                <input
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="例如：地球科學、資訊科技"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div className="w-28">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  代碼（選填）
                </label>
                <input
                  value={subjectCode}
                  onChange={(e) => setSubjectCode(e.target.value)}
                  placeholder="ESC"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm outline-none"
                />
              </div>
              <div className="w-32">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  標籤色系
                </label>
                <select
                  value={subjectColor}
                  onChange={(e) => setSubjectColor(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white outline-none"
                >
                  {SUBJECT_COLOR_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-10 px-4 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                新增科目
              </button>
            </form>

            <div className="divide-y divide-slate-100">
              {taxonomies.subjects.map((s) => {
                const c = getSubjectColor(s.color);
                return (
                  <div
                    key={s.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    {editingId === s.id ? (
                      <div className="flex items-center gap-2 flex-1 max-w-xs">
                        <input
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          className="flex-1 h-9 px-2.5 rounded-lg border border-slate-300 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => renameItem("subjects", s.id, editValue)}
                          className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-emerald-600 text-white cursor-pointer"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium border ${c.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />
                          {s.name}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(s.id);
                          setEditValue(s.name);
                        }}
                        className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem("subjects", s.id, s.name)}
                        className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Exam Categories */}
        {subTab === "categories" && (
          <>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!categoryName.trim()) return;
                const ok = await createItem("categories", {
                  name: categoryName.trim(),
                  sortOrder: taxonomies.categories.length + 1,
                });
                if (ok) setCategoryName("");
              }}
              className="flex flex-wrap items-end gap-2.5 pb-4 border-b border-slate-100"
            >
              <div className="flex-1 min-w-[180px]">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  考試類型名稱
                </label>
                <input
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  placeholder="例如：第三次段考、暑期複習考、週考"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-10 px-4 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                新增類型
              </button>
            </form>

            <div className="divide-y divide-slate-100">
              {taxonomies.categories.map((cat) => (
                <div
                  key={cat.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  {editingId === cat.id ? (
                    <div className="flex items-center gap-2 flex-1 max-w-xs">
                      <input
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        className="flex-1 h-9 px-2.5 rounded-lg border border-slate-300 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          renameItem("categories", cat.id, editValue)
                        }
                        className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-emerald-600 text-white cursor-pointer"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-sm font-semibold text-slate-900">
                      {cat.name}
                    </span>
                  )}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(cat.id);
                        setEditValue(cat.name);
                      }}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteItem("categories", cat.id, cat.name)}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Academic Years */}
        {subTab === "academic-years" && (
          <>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!yearNum.trim()) return;
                await createItem("academic-years", {
                  year: Number(yearNum),
                  semester: semesterText,
                });
              }}
              className="flex flex-wrap items-end gap-2.5 pb-4 border-b border-slate-100"
            >
              <div className="w-32">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  學年度（民國）
                </label>
                <input
                  type="number"
                  value={yearNum}
                  onChange={(e) => setYearNum(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm outline-none tabular-nums"
                />
              </div>
              <div className="w-36">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  學期
                </label>
                <select
                  value={semesterText}
                  onChange={(e) => setSemesterText(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white outline-none"
                >
                  <option value="上學期">上學期</option>
                  <option value="下學期">下學期</option>
                  <option value="全學年">全學年</option>
                  <option value="暑期">暑期</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-10 px-4 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                新增學年度
              </button>
            </form>

            <div className="divide-y divide-slate-100">
              {taxonomies.academicYears.map((y) => (
                <div
                  key={y.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <span className="text-sm font-semibold text-slate-900 tabular-nums">
                    {y.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteItem("academic-years", y.id, y.label)}
                    className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
