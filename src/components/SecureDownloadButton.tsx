"use client";

import React, { useState } from "react";
import { Download, Loader2 } from "lucide-react";

export function SecureDownloadButton({
  examId,
  kind,
  label,
  className = "",
  onDownloaded,
}: {
  examId: string;
  kind: "question" | "answer";
  label: string;
  className?: string;
  onDownloaded?: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDownload() {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/exams/${examId}/signed-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, download: true }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error || "無法產生下載連結，請稍後再試。");
        return;
      }

      const link = document.createElement("a");
      link.href = data.url;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      onDownloaded?.();
    } catch {
      setError("網路連線異常，請稍後再試。");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={handleDownload}
        disabled={loading}
        className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer disabled:opacity-60 ${className}`}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Download className="h-4 w-4" />
        )}
        <span>{loading ? "準備安全檔案..." : label}</span>
      </button>
      {error && <p className="text-xs text-rose-600 mt-1.5">{error}</p>}
    </div>
  );
}
