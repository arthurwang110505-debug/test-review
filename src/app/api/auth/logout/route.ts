import { NextResponse } from "next/server";
import { clearEmailCookie, getPublicOrigin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  // 清除 Email Cookie 即可登出；不涉及資料庫 session。

  const wantsJson = (req.headers.get("accept") || "").includes("application/json");
  const res = wantsJson
    ? NextResponse.json({ ok: true })
    : NextResponse.redirect(new URL("/login", getPublicOrigin(req)), 303);

  clearEmailCookie(res, req.headers);
  return res;
}
