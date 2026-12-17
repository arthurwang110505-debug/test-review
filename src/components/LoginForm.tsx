"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";

export function LoginForm({
  allowedDomains,
  enableLocalAuth,
  enablePreviewEntry,
  googleConfigured,
  initialError,
  nextPath,
}: {
  allowedDomains: string[];
  enableLocalAuth: boolean;
  enablePreviewEntry: boolean;
  googleConfigured: boolean;
  initialError: string | null;
  nextPath: string;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [showTestAccounts, setShowTestAccounts] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, next: nextPath }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "登入失敗，請檢查帳號與密碼。");
        setSubmitting(false);
        return;
      }
      window.location.assign(data.redirectTo || "/");
    } catch {
      setError("連線發生錯誤，請稍後再試。");
      setSubmitting(false);
    }
  }

  const googleHref = nextPath && nextPath !== "/"
    ? `/api/auth/google?next=${encodeURIComponent(nextPath)}`
    : "/api/auth/google";

  return (
    <div className="space-y-5">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm leading-relaxed"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Primary CTA: School Google Workspace OAuth */}
      <div>
        <a
          href={googleHref}
          className="w-full inline-flex items-center justify-center gap-3 px-4 py-3 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white shrink-0">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
          </span>
          <span>使用學校 Google 帳號登入</span>
        </a>
        {!googleConfigured && (
          <p className="text-[11px] text-slate-400 mt-1.5 text-center">
            （尚未設定 Google OAuth；可先用下方帳密或右下角預覽入口）
          </p>
        )}
      </div>

      {/* Fallback Local Credentials Form (for schools without Google Workspace & test accounts) */}
      {enableLocalAuth && (
        <>
          <div className="relative flex items-center">
            <div className="flex-grow border-t border-slate-200" />
            <span className="shrink mx-3 text-xs text-slate-400">
              或使用校內帳號密碼登入
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <form
            action="/api/auth/login"
            method="POST"
            onSubmit={handleSubmit}
            className="space-y-3.5"
          >
            <input type="hidden" name="next" value={nextPath} />
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                學校 Email 帳號
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={`name@${allowedDomains[0] || "school.edu.tw"}`}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15 text-sm text-slate-900 outline-none transition"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                密碼
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="請輸入密碼"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15 text-sm text-slate-900 outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={showPassword ? "隱藏密碼" : "顯示密碼"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  驗證身分中...
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4 text-slate-500" />
                  登入平台
                </>
              )}
            </button>
          </form>

          {/* Optional removable helper listing seeded test accounts */}
          {enablePreviewEntry && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowTestAccounts((v) => !v)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <span>測試用帳號密碼（正式上線前可移除）</span>
                {showTestAccounts ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
              {showTestAccounts && (
                <div className="px-3.5 pb-3 pt-1 space-y-2 border-t border-slate-200/70 text-xs">
                  <div className="flex items-center justify-between gap-2 bg-white p-2 rounded-lg border border-slate-200/70">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800">管理員帳號（含後台）</p>
                      <p className="font-mono text-[11px] text-slate-600 truncate">
                        admin@school.edu.tw / Admin@1234
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEmail("admin@school.edu.tw");
                        setPassword("Admin@1234");
                      }}
                      className="px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-medium shrink-0 cursor-pointer"
                    >
                      填入
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-white p-2 rounded-lg border border-slate-200/70">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800">學生帳號</p>
                      <p className="font-mono text-[11px] text-slate-600 truncate">
                        student@school.edu.tw / Student@1234
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEmail("student@school.edu.tw");
                        setPassword("Student@1234");
                      }}
                      className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200 font-medium shrink-0 cursor-pointer"
                    >
                      填入
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
