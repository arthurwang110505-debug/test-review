import { NextResponse, type NextRequest } from "next/server";

// 與 src/lib/config.ts 的 emailCookieName 保持一致
// （Middleware 在 Edge Runtime 無法使用 Node crypto 做 HMAC 驗證，
//   這裡僅快速檢查 Cookie 是否存在且格式看似正確；
//   實際簽名與網域驗證由 src/lib/auth.ts 的 getCurrentEmail() 負責。）
const EMAIL_COOKIE_NAME = "fhjh_exam_email";

const PUBLIC_PATHS = [
  "/login",
  "/api/health",
  "/api/auth/login",
  "/api/auth/logout",
];

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.includes(pathname)) return true;
  return (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/images/") ||
    pathname === "/favicon.ico" ||
    pathname === "/pdf.worker.min.mjs"
  );
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // 未輸入學校 Email（無登入 Cookie）時，一律導回登入頁；
  // 直接存取 PDF 靜態路徑也會在此被攔下。
  const rawCookie = request.cookies.get(EMAIL_COOKIE_NAME)?.value || "";
  const hasEmailCookie = rawCookie.split(".").length === 3;

  if (!hasEmailCookie) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "未授權存取，請先輸入以學校網域結尾的 Email 登入。" },
        { status: 401 }
      );
    }
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/" && !pathname.startsWith("/login")) {
      loginUrl.searchParams.set("next", pathname + request.nextUrl.search);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt).*)"],
};
