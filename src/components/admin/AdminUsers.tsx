"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Loader2,
  Search,
  Shield,
  ShieldOff,
  UserPlus,
  X,
} from "lucide-react";
import { formatDateTime } from "@/lib/format";

type AdminUserRow = {
  id: string;
  email: string;
  name: string;
  role: "student" | "admin";
  authProvider: "google" | "local" | "preview" | "oidc";
  isActive: boolean;
  department: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  downloadCount: number;
};

export function AdminUsers({
  currentUserId,
  primaryDomain,
  notify,
}: {
  currentUserId: string;
  primaryDomain: string;
  notify: (msg: string, tone?: "ok" | "err") => void;
}) {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  // Create form
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [department, setDepartment] = useState("");
  const [role, setRole] = useState<"student" | "admin">("student");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (search = "") => {
    setLoading(true);
    try {
      const qs = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : "";
      const res = await fetch(`/api/admin/users${qs}`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { items: AdminUserRow[] };
        setUsers(data.items);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function patchUser(
    id: string,
    payload: { role?: "student" | "admin"; isActive?: boolean },
    successMsg: string
  ) {
    const res = await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      notify(data.error || "更新失敗", "err");
      return;
    }
    notify(successMsg);
    load(q);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, department, role }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(data.error || "建立帳號失敗", "err");
        return;
      }
      setCreateOpen(false);
      setName("");
      setEmail("");
      setPassword("");
      setDepartment("");
      setRole("student");
      notify("已成功建立校內帳號");
      load(q);
    } finally {
      setSaving(false);
    }
  }

  const providerLabel = (p: string) => {
    if (p === "google") return "Google";
    if (p === "preview") return "預覽測試";
    if (p === "oidc") return "OIDC";
    return "校內帳密";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(q);
          }}
          className="flex items-center gap-2 flex-1 max-w-sm"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜尋姓名、Email 或班級單位..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-[#1E3A5F]"
            />
          </div>
          <button
            type="submit"
            className="h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium cursor-pointer"
          >
            搜尋
          </button>
        </form>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="h-10 px-4 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <UserPlus className="h-4 w-4" />
          新增校內帳號
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-x-auto">
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#1E3A5F]" />
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">使用者</th>
                <th className="py-3 px-3">驗證方式</th>
                <th className="py-3 px-3">權限角色</th>
                <th className="py-3 px-3">狀態</th>
                <th className="py-3 px-3">最近登入</th>
                <th className="py-3 px-3 text-right">下載次數</th>
                <th className="py-3 px-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {users.map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">
                        {u.name}{" "}
                        {isSelf && (
                          <span className="text-[11px] font-normal text-indigo-600">
                            （目前登入）
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                      {u.department && (
                        <p className="text-[11px] text-slate-400">
                          {u.department}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs">
                        {providerLabel(u.authProvider)}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {u.role === "admin" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold">
                          <Shield className="h-3 w-3" />
                          管理員
                        </span>
                      ) : (
                        <span className="text-xs text-slate-600">一般成員</span>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {u.isActive ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium">
                          <CheckCircle2 className="h-3 w-3" />
                          啟用中
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-xs font-medium">
                          <Ban className="h-3 w-3" />
                          已停用
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                      {formatDateTime(u.lastLoginAt)}
                    </td>
                    <td className="py-3 px-3 text-right text-xs font-semibold text-slate-700 tabular-nums">
                      {u.downloadCount}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {u.authProvider !== "preview" && (
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              patchUser(
                                u.id,
                                { role: u.role === "admin" ? "student" : "admin" },
                                u.role === "admin"
                                  ? `已取消 ${u.name} 的管理員權限`
                                  : `已將 ${u.name} 設為管理員`
                              )
                            }
                            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                          >
                            {u.role === "admin" ? (
                              <>
                                <ShieldOff className="h-3 w-3" />
                                取消管理員
                              </>
                            ) : (
                              <>
                                <Shield className="h-3 w-3" />
                                設為管理員
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() =>
                            patchUser(
                              u.id,
                              { isActive: !u.isActive },
                              u.isActive
                                ? `已停用帳號 ${u.email} 並清除其登入狀態`
                                : `已重新啟用帳號 ${u.email}`
                            )
                          }
                          className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed ${
                            u.isActive
                              ? "border-rose-200 text-rose-700 hover:bg-rose-50"
                              : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          {u.isActive ? "停用" : "啟用"}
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

      {/* Create Local User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setCreateOpen(false)}
          />
          <form
            onSubmit={handleCreate}
            className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                新增校內帳號（帳密登入）
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="h-8 w-8 rounded-lg inline-flex items-center justify-center hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  姓名 *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  學校 Email（須為 @{primaryDomain}）*
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={`user@${primaryDomain}`}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  初始密碼（至少 8 碼）*
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    班級／單位
                  </label>
                  <input
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="高一忠班"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    角色權限
                  </label>
                  <select
                    value={role}
                    onChange={(e) =>
                      setRole(e.target.value as "student" | "admin")
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white outline-none"
                  >
                    <option value="student">一般成員（學生）</option>
                    <option value="admin">管理員（教職員）</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3.5 bg-slate-50 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="h-9 px-4 rounded-xl border border-slate-200 bg-white text-sm font-medium cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-5 rounded-xl bg-[#1E3A5F] text-white text-sm font-semibold hover:bg-[#152A45] cursor-pointer disabled:opacity-60"
              >
                {saving ? "建立中..." : "建立帳號"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
