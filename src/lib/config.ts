import os from "node:os";
import path from "node:path";

const fallbackDevSecret =
  "dev-only-campus-archive-secret-change-in-production-env";

/**
 * 本平台唯一的登入條件：登入者輸入的 Email 必須以此網域結尾。
 * （預設 @st.fhjh.tp.edu.tw，可用 ALLOWED_SCHOOL_DOMAIN 覆寫，但正式環境請勿更動）
 */
export const ALLOWED_EMAIL_DOMAIN = "st.fhjh.tp.edu.tw";

const allowedEmailDomain = (
  process.env.ALLOWED_SCHOOL_DOMAIN || ALLOWED_EMAIL_DOMAIN
)
  .split(",")[0]
  ?.trim()
  .toLowerCase()
  .replace(/^@/, "") || ALLOWED_EMAIL_DOMAIN;

export const config = {
  schoolName:
    process.env.NEXT_PUBLIC_SCHOOL_NAME ||
    process.env.SCHOOL_NAME ||
    "本校教務處",
  siteTitle:
    process.env.NEXT_PUBLIC_SITE_TITLE || "校內考古題庫",
  /** 允許登入的唯一 Email 網域（不含 @） */
  allowedEmailDomain,
  /** 相容舊介面：允許網域陣列（目前僅一個） */
  allowedDomains: [allowedEmailDomain],
  primaryDomain: allowedEmailDomain,
  appUrl: process.env.APP_URL || "http://localhost:3000",
  /**
   * 網站製作者（考古題唯一上傳者）的 Email。
   * 只有在登入頁輸入此 Email 的使用者能使用 /upload 上傳頁面。
   * 未設定時，網站無法透過網頁上傳（避免他人誤用）。
   */
  authorEmail: (process.env.AUTHOR_EMAIL || "").trim().toLowerCase(),
  /**
   * 一般使用者投稿考古題的 Google 表單連結。
   * 請將 UPLOAD_FORM_URL 設為實際表單連結；未設定時顯示的仍是佔位連結。
   */
  uploadFormUrl:
    process.env.UPLOAD_FORM_URL ||
    process.env.NEXT_PUBLIC_UPLOAD_FORM_URL ||
    "https://docs.google.com/forms/d/e/REPLACE_ME/viewform",
  /** Email Cookie 與 PDF 檔案簽章共用的簽名密鑰 */
  appSecret:
    process.env.SESSION_SECRET ||
    process.env.APP_SECRET ||
    fallbackDevSecret,
  /** 相容舊名稱 */
  sessionSecret:
    process.env.SESSION_SECRET ||
    process.env.APP_SECRET ||
    fallbackDevSecret,
  emailCookieName: "fhjh_exam_email",
  emailCookieTtlDays: Number(process.env.EMAIL_COOKIE_TTL_DAYS || "30"),
  /**
   * JSON 資料檔目錄（不使用資料庫）：
   * - 一般環境：專案下的 storage/data（內含 store.json）
   * - Vercel 等 serverless：改到系統暫存目錄（暫存性質，重新部署會重置）
   */
  dataDir: process.env.DATA_DIR
    ? path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.DATA_DIR)
    : process.env.VERCEL
      ? path.join(os.tmpdir(), "campus-exam-data")
      : path.resolve(/*turbopackIgnore: true*/ process.cwd(), "storage/data"),
  storageDriver: (process.env.STORAGE_DRIVER || "local") as "local" | "s3",
  // 本機私有儲存目錄：
  // - 一般環境：專案下的 storage/pdfs（絕不放於 public/）
  // - Vercel 等 serverless 環境：檔案系統僅 /tmp 可寫，改用系統暫存目錄
  //   （注意：/tmp 內的檔案在實例回收後即消失，正式大量檔案請改用 S3/R2，見 README）
  storageLocalDir: process.env.STORAGE_LOCAL_DIR
    ? path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.STORAGE_LOCAL_DIR)
    : process.env.VERCEL
      ? path.join(os.tmpdir(), "campus-exam-pdfs")
      : path.resolve(/*turbopackIgnore: true*/ process.cwd(), "storage/pdfs"),
  maxPdfSizeBytes:
    Number(process.env.MAX_PDF_SIZE_MB || "25") * 1024 * 1024,
  signedUrlTtlSeconds: Number(process.env.SIGNED_URL_TTL_SECONDS || "300"),
};
