import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getPublicOrigin, shouldUseSecureCookie } from "@/lib/auth";
import { config, isGoogleOAuthConfigured } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const origin = getPublicOrigin(req);

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL("/login?error=oauth_not_configured", origin),
      302
    );
  }

  const reqUrl = new URL(req.url);
  const nextParam = reqUrl.searchParams.get("next") || "/";
  const state = crypto.randomBytes(24).toString("base64url");
  const redirectUri = `${origin}/api/auth/google/callback`;

  const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleUrl.searchParams.set("client_id", config.googleClientId);
  googleUrl.searchParams.set("redirect_uri", redirectUri);
  googleUrl.searchParams.set("response_type", "code");
  googleUrl.searchParams.set("scope", "openid email profile");
  googleUrl.searchParams.set("state", state);
  googleUrl.searchParams.set("prompt", "select_account");
  // Hint Google Workspace domain in chooser (strict verification still occurs server-side on callback!)
  if (config.allowedDomains.length === 1) {
    googleUrl.searchParams.set("hd", config.allowedDomains[0]);
  }

  const res = NextResponse.redirect(googleUrl.toString(), 302);
  res.cookies.set(
    "oauth_state",
    JSON.stringify({ state, next: nextParam }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: shouldUseSecureCookie(req.headers),
      path: "/",
      maxAge: 600,
    }
  );
  return res;
}
