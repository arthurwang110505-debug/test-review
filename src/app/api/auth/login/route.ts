import { NextResponse } from "next/server";
import { z } from "zod";
import {
  attachEmailCookie,
  getPublicOrigin,
  isAllowedSchoolEmail,
  logActivity,
  normalizeEmail,
} from "@/lib/auth";
import { config } from "@/lib/config";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  email: z.string().trim().min(1, "請輸入學校 Email").email("Email 格式不正確，請輸入完整信箱，例 name@st.fhjh.tp.edu.tw"),
  next: z.string().optional(),
});

function safeRedirectPath(nextPath?: string): string {
  if (!nextPath) return "/";
  if (nextPath.startsWith("/") && !nextPath.startsWith("//") && !nextPath.startsWith("/login")) {
    return nextPath;
  }
  return "/";
}

/**
 * 唯一登入方式：輸入 Email → 核對是否以 `@st.fhjh.tp.edu.tw` 結尾。
 * 不需密碼、不查資料庫帳號、無 Google OAuth；通過後寫入簽名 Email Cookie。
 */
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

  let rawBody: Record<string, unknown>;
  try {
    if (isJson) {
      rawBody = (await req.json()) as Record<string, unknown>;
    } else {
      const fd = await req.formData();
      rawBody = {
        email: String(fd.get("email") || ""),
        next: String(fd.get("next") || ""),
      };
    }
  } catch {
    return fail("invalid_email", "無效的登入請求格式，請重新輸入 Email。", 400);
  }

  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return fail(
      "invalid_email",
      parsed.error.issues[0]?.message || "請輸入有效的學校 Email。",
      400
    );
  }

  const email = normalizeEmail(parsed.data.email);

  // 核心核對：必須以 @st.fhjh.tp.edu.tw 結尾
  if (!isAllowedSchoolEmail(email)) {
    await logActivity({
      action: "auth.login.rejected",
      metadata: { email, reason: "domain_mismatch" },
      reqHeaders: req.headers,
    });
    return fail(
      "domain_mismatch",
      `登入遭拒絕：僅限以 @${config.allowedEmailDomain} 結尾的學校 Email 登入。`,
      403
    );
  }

  const redirectTo = safeRedirectPath(parsed.data.next);
  const res = isJson
    ? NextResponse.json({ ok: true, email, redirectTo })
    : NextResponse.redirect(new URL(redirectTo, origin), 303);

  attachEmailCookie(res, email, req.headers);
  return res;
}
