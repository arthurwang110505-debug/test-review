"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Download,
  EyeOff,
  FileText,
  Loader2,
  RefreshCw,
  Users,
} from "lucide-react";
import {
  formatDate,
  formatDateTime,
  getActionLabel,
  getSubjectColor,
} from "@/lib/format";

type StatsPayload = {
  summary: {
    totalExams: number;
    visibleExams: number;
    hiddenExams: number;
    withAnswer: number;
    totalDownloads: number;
    totalUsers: number;
    activeUsers: number;
    adminUsers: number;
  };
  bySubject: { id: number; name: string; color: string; count: number }[];
  byGrade: { id: number; name: string; count: number }[];
  recentUploads: {
    id: string;
    title: string;
    academicYear: number;
    semester: string;
    hasAnswer: boolean;
    isVisible: boolean;
    downloadCount: number;
    createdAt: string;
    gradeName: string;
    subjectName: string;
    subjectColor: string;
    categoryName: string;
    uploaderName: string | null;
  }[];
  recentLogs: {
    id: string;
    action: string;
    targetType: string | null;
    metadata: Record<string, unknown> | null;
    createdAt: string;
    userName: string | null;
    userEmail: string | null;
  }[];
};

export function AdminOverview({
  onJumpTab,
}: {
  onJumpTab: (tab: "exams" | "logs" | "users") => void;
}) {
  const [data, setData] = useState<StatsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/stats", { cache: "no-store" });
      if (res.ok) {
        setData((await res.json()) as StatsPayload);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (loading && !data) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 py-20 flex flex-col items-center gap-2 text-slate-500">
        <Loader2 className="h-6 w-6 animate-spin text-[#1E3A5F]" />
        <span className="text-sm">載入統計資料中...</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        無法載入統計資訊。
      </div>
    );
  }

  const s = data.summary;
  const answerRate =
    s.totalExams > 0 ? Math.round((s.withAnswer / s.totalExams) * 100) : 0;
  const maxSubjectCount = Math.max(1, ...data.bySubject.map((x) => x.count));

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">
              考古題總數
            </span>
            <span className="h-9 w-9 rounded-xl bg-indigo-50 text-[#1E3A5F] flex items-center justify-center">
              <FileText className="h-4 w-4" />
            </span>
          </div>
          <p className="text-3xl font-bold text-slate-900 tabular-nums">
            {s.totalExams}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            已公開 {s.visibleExams} 份・隱藏 {s.hiddenExams} 份
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">
              總下載次數
            </span>
            <span className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Download className="h-4 w-4" />
            </span>
          </div>
          <p className="text-3xl font-bold text-slate-900 tabular-nums">
            {s.totalDownloads.toLocaleString("zh-TW")}
          </p>
          <p className="text-xs text-slate-500 mt-1">含題目卷與參考答案卷</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">
              使用者數量
            </span>
            <span className="h-9 w-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="text-3xl font-bold text-slate-900 tabular-nums">
            {s.totalUsers}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            啟用中 {s.activeUsers} 人・管理員 {s.adminUsers} 人
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">
              含答案卷比例
            </span>
            <span className="h-9 w-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="text-3xl font-bold text-slate-900 tabular-nums">
            {answerRate}%
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            共 {s.withAnswer} 份附有參考答案
          </p>
        </div>
      </div>

      {/* Subject Distribution + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[#1E3A5F]" />
              <h2 className="text-base font-bold text-slate-900">
                各科目考卷數量
              </h2>
            </div>
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              重新整理
            </button>
          </div>
          <div className="space-y-3">
            {data.bySubject.map((subj) => {
              const c = getSubjectColor(subj.color);
              const pct = Math.round((subj.count / maxSubjectCount) * 100);
              return (
                <div key={subj.id} className="flex items-center gap-3">
                  <span className="w-14 text-xs font-semibold text-slate-700 shrink-0 text-right">
                    {subj.name}
                  </span>
                  <div className="flex-1 h-5 rounded-md bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-md transition-all duration-300 ${c.bar}`}
                      style={{ width: `${subj.count > 0 ? Math.max(4, pct) : 0}%` }}
                    />
                  </div>
                  <span className="w-10 text-xs font-bold text-slate-800 tabular-nums text-right shrink-0">
                    {subj.count}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Grade summary pills */}
          <div className="mt-6 pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 mb-2.5">
              各年級分布
            </p>
            <div className="flex flex-wrap gap-2">
              {data.byGrade.map((g) => (
                <span
                  key={g.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                >
                  <span className="font-semibold text-slate-800">{g.name}</span>
                  <span className="text-slate-500 tabular-nums">
                    {g.count} 份
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Logs */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-[#1E3A5F]" />
              <h2 className="text-base font-bold text-slate-900">最近活動紀錄</h2>
            </div>
            <button
              type="button"
              onClick={() => onJumpTab("logs")}
              className="text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer"
            >
              全部紀錄 →
            </button>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {data.recentLogs.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                尚無活動紀錄
              </p>
            ) : (
              data.recentLogs.map((log) => (
                <div key={log.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">
                      {getActionLabel(log.action)}
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {log.userName || log.userEmail || "系統／未登入"}
                    {log.metadata && typeof log.metadata.title === "string"
                      ? ` · ${log.metadata.title}`
                      : ""}
                    {log.metadata && typeof log.metadata.email === "string" && !log.userEmail
                      ? ` · ${log.metadata.email}`
                      : ""}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Uploads */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">最近上傳紀錄</h2>
          <button
            type="button"
            onClick={() => onJumpTab("exams")}
            className="text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer"
          >
            管理全部考古題 →
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">考卷名稱</th>
                <th className="py-2.5 px-3">科目／年級</th>
                <th className="py-2.5 px-3">狀態</th>
                <th className="py-2.5 px-3">上傳者</th>
                <th className="py-2.5 px-3">上傳日期</th>
                <th className="py-2.5 px-4 text-right">下載</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {data.recentUploads.map((item) => {
                const c = getSubjectColor(item.subjectColor);
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 max-w-[300px]">
                      <Link
                        href={`/exams/${item.id}`}
                        className="font-medium text-slate-900 hover:text-[#1E3A5F] line-clamp-1"
                      >
                        {item.title}
                      </Link>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium border mr-1.5 ${c.badge}`}
                      >
                        {item.subjectName}
                      </span>
                      <span className="text-xs text-slate-600">
                        {item.gradeName}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {item.isVisible ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                          已公開
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600">
                          <EyeOff className="h-3 w-3" />
                          隱藏
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-600">
                      {item.uploaderName || "—"}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                      {formatDate(item.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-semibold text-slate-700 tabular-nums">
                      {item.downloadCount}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
