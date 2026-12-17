"use client";

import React, { useCallback, useState } from "react";
import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  FileText,
  FolderTree,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { BrowserTaxonomies } from "../ExamBrowser";
import { AdminOverview } from "./AdminOverview";
import { AdminExams } from "./AdminExams";
import { AdminTaxonomies } from "./AdminTaxonomies";
import { AdminUsers } from "./AdminUsers";
import { AdminLogs } from "./AdminLogs";

type AdminTab = "overview" | "exams" | "taxonomies" | "users" | "logs";

export function AdminDashboard({
  initialTab,
  initialEditId,
  initialTaxonomies,
  currentUserId,
  primaryDomain,
}: {
  initialTab: AdminTab;
  initialEditId?: string;
  initialTaxonomies: BrowserTaxonomies;
  currentUserId: string;
  primaryDomain: string;
}) {
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [taxonomies, setTaxonomies] =
    useState<BrowserTaxonomies>(initialTaxonomies);
  const [toast, setToast] = useState<{
    msg: string;
    tone: "ok" | "err";
  } | null>(null);

  const notify = useCallback((msg: string, tone: "ok" | "err" = "ok") => {
    setToast({ msg, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3800);
  }, []);

  const reloadTaxonomies = useCallback(async () => {
    const res = await fetch("/api/taxonomies", { cache: "no-store" });
    if (res.ok) {
      setTaxonomies((await res.json()) as BrowserTaxonomies);
    }
  }, []);

  const navTabs: {
    key: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { key: "overview", label: "總覽統計", icon: BarChart3 },
    { key: "exams", label: "考古題管理", icon: FileText },
    { key: "taxonomies", label: "分類管理", icon: FolderTree },
    { key: "users", label: "使用者管理", icon: Users },
    { key: "logs", label: "活動紀錄", icon: Activity },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 rounded-full mb-2">
            <ShieldCheck className="h-3.5 w-3.5" />
            管理員專屬後台
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            校內考古題管理中心
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            管理考古題上傳與公開狀態、校內分類項目、師生帳號權限與下載統計。
          </p>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200">
        {navTabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 -mb-[5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? "border-[#1E3A5F] text-[#1E3A5F]"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
            toast.tone === "err"
              ? "bg-rose-50 border-rose-200 text-rose-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-900"
          }`}
        >
          {toast.tone === "err" ? (
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Active Tab Panel */}
      {tab === "overview" && (
        <AdminOverview onJumpTab={(target) => setTab(target)} />
      )}
      {tab === "exams" && (
        <AdminExams
          taxonomies={taxonomies}
          initialEditId={initialEditId}
          notify={notify}
        />
      )}
      {tab === "taxonomies" && (
        <AdminTaxonomies
          taxonomies={taxonomies}
          onReload={reloadTaxonomies}
          notify={notify}
        />
      )}
      {tab === "users" && (
        <AdminUsers
          currentUserId={currentUserId}
          primaryDomain={primaryDomain}
          notify={notify}
        />
      )}
      {tab === "logs" && <AdminLogs />}
    </div>
  );
}
