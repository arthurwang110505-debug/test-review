import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  attachSessionCookie,
  createSessionRecord,
  getPublicOrigin,
  logActivity,
} from "@/lib/auth";
import { config } from "@/lib/config";

export const dynamic = "force-dynamic";

/**
 * Temporary quick-preview entry requested for testing without Google OAuth.
 * Always creates a non-admin (`student`) session bound to `preview@school.edu.tw`.
 * Set `ENABLE_PREVIEW_ENTRY=false` (or delete this file + the login corner link) before going live.
 */
export async function POST(req: Request) {
  const origin = getPublicOrigin(req);
  const wantsJson = (req.headers.get("accept") || "").includes("application/json");

  if (!config.enablePreviewEntry) {
    if (wantsJson) {
      return NextResponse.json(
        { error: "測試預覽入口已關閉。" },
        { status: 403 }
      );
    }
    return NextResponse.redirect(
      new URL("/login?error=preview_disabled", origin),
      303
    );
  }

  const previewEmail = `preview@${config.primaryDomain}`;
  let rows = await db
    .select()
    .from(users)
    .where(eq(users.email, previewEmail))
    .limit(1);

  let previewUser = rows[0];

  if (!previewUser) {
    // Also check default seeded email if primaryDomain was customized
    rows = await db
      .select()
      .from(users)
      .where(eq(users.email, "preview@school.edu.tw"))
      .limit(1);
    previewUser = rows[0];
  }

  if (!previewUser) {
    const inserted = await db
      .insert(users)
      .values({
        email: previewEmail,
        name: "預覽訪客",
        role: "student",
        authProvider: "preview",
        passwordHash: null,
        emailVerified: true,
        isActive: true,
        department: "測試預覽模式",
      })
      .returning();
    previewUser = inserted[0];
  } else if (!previewUser.isActive) {
    // Re-enable only if admin specifically deactivated; otherwise respect deactivation
    return NextResponse.redirect(
      new URL("/login?error=account_disabled", origin),
      303
    );
  }

  const { rawToken, expiresAt } = await createSessionRecord(
    previewUser.id,
    req.headers
  );

  await logActivity({
    userId: previewUser.id,
    action: "auth.login.preview",
    targetType: "user",
    targetId: previewUser.id,
    reqHeaders: req.headers,
  });

  const res = wantsJson
    ? NextResponse.json({ ok: true, redirectTo: "/" })
    : NextResponse.redirect(new URL("/", origin), 303);

  attachSessionCookie(res, rawToken, expiresAt, req.headers);
  return res;
}
