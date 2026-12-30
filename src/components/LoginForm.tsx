"use client";

import React, { useState } from "react";
import { AlertCircle, Loader2, Mail } from "lucide-react";

export function LoginForm({
  allowedEmailDomain,
  initialError,
  nextPath,
}: {
  allowedEmailDomain: string;
  initialError: string | null;
  nextPath: string;
}) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), next: nextPath }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "登入失敗，請確認 Email 是否以學校網域結尾。");
        setSubmitting(false);
        return;
      }
      window.location.assign(data.redirectTo || "/");
    } catch {
      setError("連線發生錯誤，請稍後再試。");
      setSubmitting(false);
    }
  }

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
            學校 Email
          </label>
          <div className="relative">
            <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="login-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={`name@${allowedEmailDomain}`}
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15 text-sm text-slate-900 outline-none transition"
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            僅限以 @{allowedEmailDomain} 結尾的學校 Email，無需密碼。
          </p>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              核對 Email 中...
            </>
          ) : (
            "進入平台"
          )}
        </button>
      </form>
    </div>
  );
}
