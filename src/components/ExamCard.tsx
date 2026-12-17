"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  Download,
  EyeOff,
  FileText,
} from "lucide-react";
import type { ExamListItem } from "@/lib/queries";
import { formatDate, getSubjectColor } from "@/lib/format";

export function FavoriteButton({
  examId,
  initialFavorited,
  onChange,
  variant = "icon",
}: {
  examId: string;
  initialFavorited: boolean;
  onChange?: (next: boolean) => void;
  variant?: "icon" | "full";
}) {
  const [favorited, setFavorited] = useState(initialFavorited);
  const [busy, setBusy] = useState(false);

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    const next = !favorited;
    setFavorited(next);
    setBusy(true);
    try {
      const res = next
        ? await fetch("/api/favorites", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ examId }),
          })
        : await fetch(`/api/favorites/${examId}`, { method: "DELETE" });

      if (!res.ok) {
        setFavorited(!next);
      } else {
        onChange?.(next);
      }
    } catch {
      setFavorited(!next);
    } finally {
      setBusy(false);
    }
  }

  if (variant === "full") {
    return (
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
          favorited
            ? "bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100/80"
            : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
        }`}
      >
        <Bookmark
          className={`h-4 w-4 ${favorited ? "fill-amber-500 text-amber-500" : ""}`}
        />
        {favorited ? "已加入個人收藏" : "收藏此考古題"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      title={favorited ? "移除收藏" : "加入收藏"}
      aria-label={favorited ? "移除收藏" : "加入收藏"}
      className={`inline-flex items-center justify-center h-8 w-8 rounded-lg border transition-colors cursor-pointer shrink-0 ${
        favorited
          ? "bg-amber-50 border-amber-200 text-amber-600 hover:bg-amber-100"
          : "bg-white border-transparent text-slate-400 hover:text-slate-700 hover:bg-slate-100"
      }`}
    >
      <Bookmark className={`h-4 w-4 ${favorited ? "fill-amber-500" : ""}`} />
    </button>
  );
}

export function ExamCard({
  exam,
  onFavoriteChange,
}: {
  exam: ExamListItem;
  onFavoriteChange?: (examId: string, next: boolean) => void;
}) {
  const color = getSubjectColor(exam.subject.color);

  return (
    <article className="group relative flex flex-col bg-white rounded-2xl border border-slate-200/90 hover:border-[#1E3A5F]/40 hover:shadow-md hover:shadow-slate-900/[0.04] transition-all duration-150 p-5 min-w-0">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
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
          {exam.hasAnswer && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200/80">
              <CheckCircle2 className="h-3 w-3 text-amber-600" />
              含答案
            </span>
          )}
          {!exam.isVisible && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-200 text-slate-700">
              <EyeOff className="h-3 w-3" />
              已隱藏
            </span>
          )}
        </div>
        <div className="relative z-10">
          <FavoriteButton
            examId={exam.id}
            initialFavorited={exam.isFavorited}
            onChange={(next) => onFavoriteChange?.(exam.id, next)}
          />
        </div>
      </div>

      <Link
        href={`/exams/${exam.id}`}
        className="flex-1 flex flex-col focus:outline-none"
      >
        <h3 className="text-[15px] font-semibold text-slate-900 group-hover:text-[#1E3A5F] transition-colors leading-snug line-clamp-2 mb-2">
          {exam.title}
        </h3>
        <p className="text-xs text-slate-500 mb-3 tabular-nums">
          {exam.academicYear}學年度・{exam.semester}・{exam.category.name}
        </p>
        {exam.description && (
          <p className="text-xs text-slate-500/90 line-clamp-2 leading-relaxed mb-4">
            {exam.description}
          </p>
        )}
      </Link>

      <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 tabular-nums gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <FileText className="h-3.5 w-3.5 text-slate-400" />
            {exam.pageCount} 頁
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Download className="h-3.5 w-3.5 text-slate-400" />
            {exam.downloadCount}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-slate-400 whitespace-nowrap">
          <Calendar className="h-3 w-3" />
          {formatDate(exam.createdAt)}
        </span>
      </div>
    </article>
  );
}
