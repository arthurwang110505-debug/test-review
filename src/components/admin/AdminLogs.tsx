"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { ACTION_LABELS, formatDateTime, getActionLabel } from "@/lib/format";

type LogRow = {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  userName: string | null;
  userEmail: string | null;
};

export function AdminLogs() {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs =
        actionFilter !== "all"
          ? `?action=${encodeURIComponent(actionFilter)}`
          : "";
      const res = await fetch(`/api/admin/logs${qs}`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { items: LogRow[] };
        setLogs(data.items);
      }
    } finally {
      setLoading(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 outline-none focus:border-[#1E3A5F]"
        >
          <option value="all">全部操作類型</option>
          {Object.entries(ACTION_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          重新整理
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-x-auto">
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#1E3A5F]" />
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">時間</th>
                <th className="py-3 px-3">操作者</th>
                <th className="py-3 px-3">動作</th>
                <th className="py-3 px-3">詳細摘要</th>
                <th className="py-3 px-4">IP 位址</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {logs.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 whitespace-nowrap text-slate-500 tabular-nums">
                    {formatDateTime(l.createdAt)}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="font-semibold text-slate-800">
                      {l.userName || "系統／未登入"}
                    </span>
                    {l.userEmail && (
                      <span className="block text-[11px] text-slate-400">
                        {l.userEmail}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-md font-medium ${
                        l.action === "auth.login.rejected" ||
                        l.action === "exam.delete"
                          ? "bg-rose-50 text-rose-700"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {getActionLabel(l.action)}
                    </span>
                  </td>
                  <td className="py-3 px-3 max-w-[340px] truncate text-slate-600">
                    {l.metadata ? JSON.stringify(l.metadata) : "—"}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-mono text-slate-400">
                    {l.ipAddress || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
