import path from "node:path";

const fallbackDevSecret =
  "dev-only-campus-archive-secret-change-in-production-env";

export const config = {
  schoolName:
    process.env.NEXT_PUBLIC_SCHOOL_NAME ||
    process.env.SCHOOL_NAME ||
    "本校教務處",
  siteTitle:
    process.env.NEXT_PUBLIC_SITE_TITLE || "校內考古題庫",
  allowedDomains: (process.env.ALLOWED_SCHOOL_DOMAIN || "school.edu.tw")
    .split(",")
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean),
  primaryDomain:
    (process.env.ALLOWED_SCHOOL_DOMAIN || "school.edu.tw")
      .split(",")[0]
      ?.trim()
      .toLowerCase()
      .replace(/^@/, "") || "school.edu.tw",
  appUrl: process.env.APP_URL || "http://localhost:3000",
  sessionSecret: process.env.SESSION_SECRET || fallbackDevSecret,
  sessionCookieName: "campus_archive_session",
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS || "7"),
  googleClientId: process.env.GOOGLE_CLIENT_ID || "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
  initialAdminEmails: (process.env.INITIAL_ADMIN_EMAILS || "admin@school.edu.tw")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  // Temporary preview entry & demo credentials panel on /login.
  // Set ENABLE_PREVIEW_ENTRY=false in production (or delete the block in /login).
  enablePreviewEntry: process.env.ENABLE_PREVIEW_ENTRY !== "false",
  // Allow email/password login for schools without Google Workspace (and test accounts).
  enableLocalAuth: process.env.ENABLE_LOCAL_AUTH !== "false",
  storageDriver: (process.env.STORAGE_DRIVER || "local") as "local" | "s3",
  storageLocalDir: path.resolve(
    process.cwd(),
    process.env.STORAGE_LOCAL_DIR || "storage/pdfs"
  ),
  maxPdfSizeBytes:
    Number(process.env.MAX_PDF_SIZE_MB || "25") * 1024 * 1024,
  signedUrlTtlSeconds: Number(process.env.SIGNED_URL_TTL_SECONDS || "300"),
};

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    config.googleClientId &&
      config.googleClientSecret &&
      !config.googleClientId.startsWith("your-") &&
      !config.googleClientSecret.startsWith("your-")
  );
}
