import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  destroyCurrentSession,
  getCurrentUser,
  getPublicOrigin,
  logActivity,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (user) {
    await logActivity({
      userId: user.id,
      action: "auth.logout",
      targetType: "user",
      targetId: user.id,
      reqHeaders: req.headers,
    });
  }
  await destroyCurrentSession();

  const wantsJson = (req.headers.get("accept") || "").includes("application/json");
  const res = wantsJson
    ? NextResponse.json({ ok: true })
    : NextResponse.redirect(new URL("/login", getPublicOrigin(req)), 303);

  clearSessionCookie(res, req.headers);
  return res;
}
