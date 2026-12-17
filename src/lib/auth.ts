import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, sessions, users, type SafeUser } from "@/db/schema";
import { config } from "./config";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function hashSessionToken(rawToken: string): string {
  return crypto
    .createHmac("sha256", config.sessionSecret)
    .update(rawToken)
    .digest("hex");
}

export function isAllowedSchoolEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex <= 0) return false;
  const domain = normalized.slice(atIndex + 1);
  return config.allowedDomains.includes(domain);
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

export function toSafeUser(user: typeof users.$inferSelect): SafeUser {
  const { passwordHash: _ignored, ...safe } = user;
  void _ignored;
  return safe;
}

export async function createSessionRecord(
  userId: string,
  reqHeaders?: Headers
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(
    Date.now() + config.sessionTtlDays * 24 * 60 * 60 * 1000
  );

  await db.insert(sessions).values({
    tokenHash,
    userId,
    expiresAt,
    ipAddress: getClientIp(reqHeaders),
    userAgent: reqHeaders?.get("user-agent")?.slice(0, 300) || null,
  });

  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, userId));

  return { rawToken, expiresAt };
}

export function attachSessionCookie(
  res: NextResponse,
  rawToken: string,
  expiresAt: Date,
  reqHeaders?: Headers
): void {
  res.cookies.set(config.sessionCookieName, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(reqHeaders),
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: NextResponse, reqHeaders?: Headers): void {
  res.cookies.set(config.sessionCookieName, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(reqHeaders),
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(config.sessionCookieName)?.value;
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  const rows = await db
    .select({
      user: users,
      sessionId: sessions.id,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  const row = rows[0];
  if (!row || !row.user.isActive) {
    return null;
  }

  return toSafeUser(row.user);
}

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(config.sessionCookieName)?.value;
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

export async function requirePageUser(): Promise<SafeUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requirePageAdmin(): Promise<SafeUser> {
  const user = await requirePageUser();
  if (user.role !== "admin") {
    redirect("/?error=forbidden");
  }
  return user;
}

export async function requireApiUser(): Promise<
  { user: SafeUser; error: null } | { user: null; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json(
        { error: "未授權存取，請先使用本校帳號登入。" },
        { status: 401 }
      ),
    };
  }
  return { user, error: null };
}

export async function requireApiAdmin(): Promise<
  { user: SafeUser; error: null } | { user: null; error: NextResponse }
> {
  const result = await requireApiUser();
  if (result.error) return result;
  if (result.user.role !== "admin") {
    return {
      user: null,
      error: NextResponse.json(
        { error: "權限不足，僅管理員可執行此操作。" },
        { status: 403 }
      ),
    };
  }
  return result;
}

export async function logActivity(params: {
  userId?: string | null;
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
      userId: params.userId ?? null,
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

// Short-lived HMAC-signed token bound to (userId, examId, kind) for PDF access
export type FileTokenPayload = {
  uid: string;
  eid: string;
  kind: "question" | "answer";
  exp: number;
};

export function signFileToken(params: {
  userId: string;
  examId: string;
  kind: "question" | "answer";
  ttlSeconds?: number;
}): { token: string; expiresAt: number } {
  const ttl = params.ttlSeconds ?? config.signedUrlTtlSeconds;
  const expiresAt = Math.floor(Date.now() / 1000) + ttl;
  const payload: FileTokenPayload = {
    uid: params.userId,
    eid: params.examId,
    kind: params.kind,
    exp: expiresAt,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", config.sessionSecret)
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
    .createHmac("sha256", config.sessionSecret)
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
      !parsed.uid ||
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
