export function formatDate(input: Date | string | null | undefined): string {
  if (!input) return "—";
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "—";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}/${m}/${day}`;
}

export function formatDateTime(
  input: Date | string | null | undefined
): string {
  if (!input) return "—";
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "—";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${y}/${m}/${day} ${hh}:${mm}`;
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "早安";
  if (hour < 18) return "午安";
  return "晚安";
}

export type SubjectColorKey =
  | "indigo"
  | "blue"
  | "rose"
  | "emerald"
  | "amber"
  | "violet"
  | "cyan"
  | "teal"
  | "orange"
  | "slate";

const SUBJECT_COLOR_MAP: Record<
  SubjectColorKey,
  { badge: string; dot: string; bar: string; soft: string }
> = {
  indigo: {
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200/70",
    dot: "bg-indigo-500",
    bar: "bg-indigo-600",
    soft: "bg-indigo-50/70 text-indigo-800 hover:bg-indigo-100/80 border-indigo-100",
  },
  blue: {
    badge: "bg-blue-50 text-blue-700 border-blue-200/70",
    dot: "bg-blue-500",
    bar: "bg-blue-600",
    soft: "bg-blue-50/70 text-blue-800 hover:bg-blue-100/80 border-blue-100",
  },
  rose: {
    badge: "bg-rose-50 text-rose-700 border-rose-200/70",
    dot: "bg-rose-500",
    bar: "bg-rose-500",
    soft: "bg-rose-50/70 text-rose-800 hover:bg-rose-100/80 border-rose-100",
  },
  emerald: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
    dot: "bg-emerald-500",
    bar: "bg-emerald-600",
    soft: "bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/80 border-emerald-100",
  },
  amber: {
    badge: "bg-amber-50 text-amber-800 border-amber-200/70",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
    soft: "bg-amber-50/70 text-amber-900 hover:bg-amber-100/80 border-amber-100",
  },
  violet: {
    badge: "bg-violet-50 text-violet-700 border-violet-200/70",
    dot: "bg-violet-500",
    bar: "bg-violet-600",
    soft: "bg-violet-50/70 text-violet-800 hover:bg-violet-100/80 border-violet-100",
  },
  cyan: {
    badge: "bg-cyan-50 text-cyan-700 border-cyan-200/70",
    dot: "bg-cyan-500",
    bar: "bg-cyan-600",
    soft: "bg-cyan-50/70 text-cyan-800 hover:bg-cyan-100/80 border-cyan-100",
  },
  teal: {
    badge: "bg-teal-50 text-teal-700 border-teal-200/70",
    dot: "bg-teal-500",
    bar: "bg-teal-600",
    soft: "bg-teal-50/70 text-teal-800 hover:bg-teal-100/80 border-teal-100",
  },
  orange: {
    badge: "bg-orange-50 text-orange-700 border-orange-200/70",
    dot: "bg-orange-500",
    bar: "bg-orange-500",
    soft: "bg-orange-50/70 text-orange-800 hover:bg-orange-100/80 border-orange-100",
  },
  slate: {
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-500",
    bar: "bg-slate-600",
    soft: "bg-slate-100/80 text-slate-800 hover:bg-slate-200/70 border-slate-200",
  },
};

export function getSubjectColor(color?: string | null) {
  if (!color) return SUBJECT_COLOR_MAP.indigo;
  return (
    SUBJECT_COLOR_MAP[color as SubjectColorKey] ?? SUBJECT_COLOR_MAP.indigo
  );
}

export const SUBJECT_COLOR_OPTIONS: { value: SubjectColorKey; label: string }[] =
  [
    { value: "rose", label: "胭脂紅" },
    { value: "blue", label: "學院藍" },
    { value: "indigo", label: "靛青" },
    { value: "emerald", label: "森綠" },
    { value: "amber", label: "琥珀" },
    { value: "violet", label: "紫羅蘭" },
    { value: "cyan", label: "青藍" },
    { value: "teal", label: "湖水綠" },
    { value: "orange", label: "暖橘" },
    { value: "slate", label: "岩灰" },
  ];

/**
 * Parses a page range string like "1-3, 5, 7-8" into sorted unique 1-based page numbers.
 */
export function parsePageRange(
  input: string,
  totalPages: number
): { pages: number[]; error: string | null } {
  const trimmed = input.trim();
  if (!trimmed) {
    return { pages: [], error: "請輸入要列印的頁碼，例如：1-2, 4" };
  }
  const normalized = trimmed
    .replace(/，/g, ",")
    .replace(/[～~—–]/g, "-")
    .replace(/\s+/g, "");

  const parts = normalized.split(",").filter(Boolean);
  const pageSet = new Set<number>();

  for (const part of parts) {
    if (part.includes("-")) {
      const bounds = part.split("-");
      if (bounds.length !== 2 || !bounds[0] || !bounds[1]) {
        return { pages: [], error: `頁碼格式錯誤：「${part}」` };
      }
      const start = Number(bounds[0]);
      const end = Number(bounds[1]);
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 1 ||
        end < 1 ||
        start > end ||
        end > totalPages
      ) {
        return {
          pages: [],
          error: `頁碼範圍超出（本份共 ${totalPages} 頁）：「${part}」`,
        };
      }
      for (let p = start; p <= end; p++) {
        pageSet.add(p);
      }
    } else {
      const num = Number(part);
      if (!Number.isInteger(num) || num < 1 || num > totalPages) {
        return {
          pages: [],
          error: `頁碼超出範圍（本份共 ${totalPages} 頁）：「${part}」`,
        };
      }
      pageSet.add(num);
    }
  }

  const pages = Array.from(pageSet).sort((a, b) => a - b);
  if (pages.length === 0) {
    return { pages: [], error: "請至少選擇一個有效頁碼" };
  }
  return { pages, error: null };
}

export const ACTION_LABELS: Record<string, string> = {
  "auth.login.google": "Google 帳號登入",
  "auth.login.local": "帳號密碼登入",
  "auth.login.preview": "快速預覽入口登入",
  "auth.login.rejected": "登入遭拒絕（網域/狀態）",
  "auth.logout": "登出系統",
  "exam.create": "新增考古題",
  "exam.batch_create": "批次上傳考古題",
  "exam.update": "編輯考古題",
  "exam.delete": "刪除考古題",
  "exam.download": "下載考古題 PDF",
  "favorite.add": "收藏考古題",
  "favorite.remove": "移除收藏",
  "taxonomy.create": "新增分類項目",
  "taxonomy.update": "更新分類項目",
  "taxonomy.delete": "刪除分類項目",
  "user.create": "建立校內帳號",
  "user.update": "變更使用者權限/狀態",
};

export function getActionLabel(action: string): string {
  return ACTION_LABELS[action] || action;
}

export const AUTH_ERROR_MESSAGES: Record<string, string> = {
  oauth_not_configured:
    "尚未設定學校 Google OAuth 憑證（GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET）。請管理者於環境變數設定後再試，或先使用下方帳號密碼／右下角預覽入口登入。",
  oauth_state_invalid: "登入驗證狀態已過期或無效，請重新點擊登入。",
  oauth_failed: "與 Google 驗證伺服器連線失敗，請稍後再試。",
  email_unverified: "您的 Google 帳號 Email 尚未完成驗證，無法登入本平台。",
  domain_mismatch:
    "登入遭拒絕：此平台僅限本校指定網域的學校帳號登入，請切換為學校帳號後再試。",
  account_disabled: "此帳號已被管理員停用，如有疑問請洽詢本校教務處。",
  invalid_credentials: "帳號或密碼錯誤，請確認後重新輸入。",
  local_auth_disabled: "本平台目前僅開放學校 Google 帳號登入。",
  preview_disabled: "測試預覽入口已關閉，請使用本校帳號登入。",
  forbidden: "您的帳號沒有管理員權限，無法存取管理後台。",
};

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
