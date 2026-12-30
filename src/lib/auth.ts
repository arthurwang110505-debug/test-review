import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { config } from "./config";

/**
 * 登入機制（已簡化）：
 * - 不需密碼、不串接 Google OAuth、不建立資料庫帳號 / session。
 * - 使用者只需要在登入頁輸入 Email；伺服器核對該 Email 是否以
 *   `@st.fhjh.tp.edu.tw` 結尾（`isAllowedSchoolEmail`）。
 * - 核對通過後，伺服器在 HttpOnly Cookie 寫入「email.到期時間.HMAC簽章」，
 *   之後所有頁面 / API 都只驗證這枚簽名 Cookie。
 *
 * 注意：此機制不會驗證輸入者真的持有該信箱（依產品需求以網域核對代替
 * 完整身分驗證），因此收藏 / 下載紀錄是依「輸入的 Email」區分。
 */

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * 核對 Email 是否以 `@st.fhjh.tp.edu.tw` 結尾。
 * 要求格式為 `<local>@st.fhjh.tp.edu.tw`（恰一個 @、local 不為空、不含空白）。
 */
export function isAllowedSchoolEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  if (!/^[^\s@]+@[^\s@]+$/.test(normalized)) return false;
  const domain = normalized.slice(normalized.lastIndexOf("@") + 1);
  return domain === config.allowedEmailDomain;
}

/** 是否為網站製作者（考古題唯一上傳者） */
export function isAuthorEmail(email: string | null | undefined): boolean {
  if (!email || !config.authorEmail) return false;
  return normalizeEmail(email) === config.authorEmail;
}

export function shouldUseSecureCookie(reqHeaders?: Headers): boolean {
  if (reqHeaders) {
    const proto = reqHeaders.get("x-forwarded-proto");
    if (proto) {
      return proto.split(",")[0].trim().toLowerCase() === "https";
    }
    const host = reqHeaders.get("host") || "";
    if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) {
      return false;
    }
  }
  return config.appUrl.startsWith("https://") && process.env.NODE_ENV === "production";
}

export function getClientIp(reqHeaders?: Headers): string {
  if (!reqHeaders) return "unknown";
  const forwarded = reqHeaders.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return reqHeaders.get("x-real-ip") || "unknown";
}

export function getPublicOrigin(req: Request): string {
  const forwardedHost = req.headers.get("x-forwarded-host");
  const forwardedProto = req.headers.get("x-forwarded-proto");
  if (forwardedHost) {
    const proto = forwardedProto ? forwardedProto.split(",")[0].trim() : "https";
    return `${proto}://${forwardedHost.split(",")[0].trim()}`;
  }
  const host = req.headers.get("host");
  if (host) {
    const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
    return `${isLocal ? "http" : "https"}://${host}`;
  }
  return config.appUrl;
}

// ---------------------------------------------------------------------------
// Email Cookie（email.到期時間.HMAC 簽章）
// ---------------------------------------------------------------------------

function signEmailPayload(payload: string): string {
  return crypto
    .createHmac("sha256", config.appSecret)
    .update(`email:${payload}`)
    .digest("base64url");
}

export function createEmailCookieValue(email: string): string {
  const normalized = normalizeEmail(email);
  const exp = Math.floor(Date.now() / 1000) + config.emailCookieTtlDays * 24 * 60 * 60;
  const encodedEmail = Buffer.from(normalized, "utf8").toString("base64url");
  const payload = `${encodedEmail}.${exp}`;
  return `${payload}.${signEmailPayload(payload)}`;
}

export function verifyEmailCookieValue(value: string): string | null {
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [encodedEmail, expText, sig] = parts;
  if (!encodedEmail || !expText || !sig) return null;

  const expectedSig = signEmailPayload(`${encodedEmail}.${expText}`);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  const exp = Number(expText);
  if (!Number.isInteger(exp) || exp < Math.floor(Date.now() / 1000)) return null;

  try {
    const email = normalizeEmail(
      Buffer.from(encodedEmail, "base64url").toString("utf8")
    );
    return isAllowedSchoolEmail(email) ? email : null;
  } catch {
    return null;
  }
}

/** 從 Cookie 取得目前登入 Email；未登入或 Cookie 無效回傳 null */
export async function getCurrentEmail(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(config.emailCookieName)?.value;
  if (!raw) return null;
  return verifyEmailCookieValue(raw);
}

export function attachEmailCookie(
  res: NextResponse,
  email: string,
  reqHeaders?: Headers
): void {
  res.cookies.set(config.emailCookieName, createEmailCookieValue(email), {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(reqHeaders),
    path: "/",
    maxAge: config.emailCookieTtlDays * 24 * 60 * 60,
  });
}

export function clearEmailCookie(res: NextResponse, reqHeaders?: Headers): void {
  res.cookies.set(config.emailCookieName, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(reqHeaders),
    path: "/",
    maxAge: 0,
  });
}

// ---------------------------------------------------------------------------
// 頁面 / API 守衛
// ---------------------------------------------------------------------------

export async function requirePageEmail(): Promise<string> {
  const email = await getCurrentEmail();
  if (!email) {
    redirect("/login");
  }
  return email;
}

export async function requireApiEmail(): Promise<
  { email: string; error: null } | { email: null; error: NextResponse }
> {
  const email = await getCurrentEmail();
  if (!email) {
    return {
      email: null,
      error: NextResponse.json(
        { error: "未授權存取，請先輸入以學校網域結尾的 Email 登入。" },
        { status: 401 }
      ),
    };
  }
  return { email, error: null };
}

/** 僅網站製作者可呼叫的上傳 API */
export async function requireApiAuthor(): Promise<
  { email: string; error: null } | { email: null; error: NextResponse }
> {
  const result = await requireApiEmail();
  if (result.error) return result;
  if (!isAuthorEmail(result.email)) {
    return {
      email: null,
      error: NextResponse.json(
        { error: "僅限網站製作者上傳考古題。一般使用者投稿請改用 Google 表單。" },
        { status: 403 }
      ),
    };
  }
  return result;
}

// ---------------------------------------------------------------------------
// 活動紀錄（僅供伺服器端簡易留痕；無後台檢視頁面）
// ---------------------------------------------------------------------------

export async function logActivity(params: {
  email?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  reqHeaders?: Headers;
}): Promise<void> {
  try {
    let ip = "unknown";
    if (params.reqHeaders) {
      ip = getClientIp(params.reqHeaders);
    } else {
      try {
        const h = await headers();
        ip = getClientIp(h);
      } catch {
        ip = "system";
      }
    }
    await db.insert(activityLogs).values({
      email: params.email ? normalizeEmail(params.email) : null,
      action: params.action,
      targetType: params.targetType ?? null,
      targetId: params.targetId ?? null,
      metadata: params.metadata ?? null,
      ipAddress: ip,
    });
  } catch (err) {
    console.error("[activity_log] failed to write:", err);
  }
}

// ---------------------------------------------------------------------------
// 短效 PDF 檔案簽章（綁定 Email + 考卷 + 檔案種類）
// ---------------------------------------------------------------------------

export type FileTokenPayload = {
  email: string;
  eid: string;
  kind: "question" | "answer";
  exp: number;
};

export function signFileToken(params: {
  email: string;
  examId: string;
  kind: "question" | "answer";
  ttlSeconds?: number;
}): { token: string; expiresAt: number } {
  const ttl = params.ttlSeconds ?? config.signedUrlTtlSeconds;
  const expiresAt = Math.floor(Date.now() / 1000) + ttl;
  const payload: FileTokenPayload = {
    email: normalizeEmail(params.email),
    eid: params.examId,
    kind: params.kind,
    exp: expiresAt,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", config.appSecret)
    .update(`file:${encoded}`)
    .digest("base64url");
  return { token: `${encoded}.${sig}`, expiresAt };
}

export function verifyFileToken(token: string): FileTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", config.appSecret)
    .update(`file:${encoded}`)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as FileTokenPayload;
    if (
      !parsed.email ||
      !parsed.eid ||
      (parsed.kind !== "question" && parsed.kind !== "answer") ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
