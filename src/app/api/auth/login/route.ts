import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  attachSessionCookie,
  createSessionRecord,
  getPublicOrigin,
  isAllowedSchoolEmail,
  logActivity,
  toSafeUser,
  verifyPassword,
} from "@/lib/auth";
import { config } from "@/lib/config";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  email: z.string().trim().email("請輸入有效的學校 Email 格式"),
  password: z.string().min(1, "請輸入密碼"),
  next: z.string().optional(),
});

function safeRedirectPath(nextPath?: string): string {
  if (!nextPath) return "/";
  if (nextPath.startsWith("/") && !nextPath.startsWith("//") && !nextPath.startsWith("/login")) {
    return nextPath;
  }
  return "/";
}

export async function POST(req: Request) {
  const contentType = req.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const origin = getPublicOrigin(req);

  const fail = (code: string, message: string, status = 400) => {
    if (isJson) {
      return NextResponse.json({ error: message, code }, { status });
    }
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(code)}`, origin),
      303
    );
  };

  if (!config.enableLocalAuth) {
    return fail("local_auth_disabled", "本平台目前僅開放學校 Google 帳號登入。", 403);
  }

  let rawBody: Record<string, unknown>;
  try {
    if (isJson) {
      rawBody = (await req.json()) as Record<string, unknown>;
    } else {
      const fd = await req.formData();
      rawBody = {
        email: String(fd.get("email") || ""),
        password: String(fd.get("password") || ""),
        next: String(fd.get("next") || ""),
      };
    }
  } catch {
    return fail("invalid_credentials", "無效的登入請求格式。", 400);
  }

  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return fail(
      "invalid_credentials",
      parsed.error.issues[0]?.message || "請填寫有效的帳號與密碼。",
      400
    );
  }

  const email = parsed.data.email.toLowerCase();
  const { password } = parsed.data;

  // Strict backend domain validation
  if (!isAllowedSchoolEmail(email)) {
    await logActivity({
      action: "auth.login.rejected",
      metadata: { email, reason: "domain_mismatch", provider: "local" },
      reqHeaders: req.headers,
    });
    return fail(
      "domain_mismatch",
      `僅限 @${config.allowedDomains.join("、@")} 網域之學校帳號登入。`,
      403
    );
  }

  const rows = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  const user = rows[0];

  if (!user || !user.passwordHash) {
    await logActivity({
      action: "auth.login.rejected",
      metadata: { email, reason: "invalid_credentials", provider: "local" },
      reqHeaders: req.headers,
    });
    return fail("invalid_credentials", "帳號或密碼錯誤，請確認後重新輸入。", 401);
  }

  if (!user.isActive) {
    await logActivity({
      userId: user.id,
      action: "auth.login.rejected",
      metadata: { email, reason: "account_disabled", provider: "local" },
      reqHeaders: req.headers,
    });
    return fail("account_disabled", "此帳號已被管理員停用。", 403);
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    await logActivity({
      userId: user.id,
      action: "auth.login.rejected",
      metadata: { email, reason: "wrong_password", provider: "local" },
      reqHeaders: req.headers,
    });
    return fail("invalid_credentials", "帳號或密碼錯誤，請確認後重新輸入。", 401);
  }

  const { rawToken, expiresAt } = await createSessionRecord(user.id, req.headers);
  await logActivity({
    userId: user.id,
    action: "auth.login.local",
    targetType: "user",
    targetId: user.id,
    reqHeaders: req.headers,
  });

  const redirectTo = safeRedirectPath(parsed.data.next);
  const res = isJson
    ? NextResponse.json({ ok: true, user: toSafeUser(user), redirectTo })
    : NextResponse.redirect(new URL(redirectTo, origin), 303);

  attachSessionCookie(res, rawToken, expiresAt, req.headers);
  return res;
}
