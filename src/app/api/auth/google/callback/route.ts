import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  attachSessionCookie,
  createSessionRecord,
  getPublicOrigin,
  isAllowedSchoolEmail,
  logActivity,
  shouldUseSecureCookie,
} from "@/lib/auth";
import { config, isGoogleOAuthConfigured } from "@/lib/config";

export const dynamic = "force-dynamic";

type GoogleUserInfo = {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
  hd?: string;
};

export async function GET(req: Request) {
  const origin = getPublicOrigin(req);
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  const redirectError = (errCode: string) => {
    const r = NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(errCode)}`, origin),
      302
    );
    r.cookies.set("oauth_state", "", {
      httpOnly: true,
      sameSite: "lax",
      secure: shouldUseSecureCookie(req.headers),
      path: "/",
      maxAge: 0,
    });
    return r;
  };

  if (!isGoogleOAuthConfigured()) {
    return redirectError("oauth_not_configured");
  }

  if (oauthError || !code || !state) {
    return redirectError("oauth_failed");
  }

  const cookieStore = await cookies();
  const rawStateCookie = cookieStore.get("oauth_state")?.value;
  if (!rawStateCookie) {
    return redirectError("oauth_state_invalid");
  }

  let storedState = "";
  let nextPath = "/";
  try {
    const parsed = JSON.parse(rawStateCookie) as {
      state?: string;
      next?: string;
    };
    storedState = parsed.state || "";
    if (
      parsed.next &&
      parsed.next.startsWith("/") &&
      !parsed.next.startsWith("//") &&
      !parsed.next.startsWith("/login")
    ) {
      nextPath = parsed.next;
    }
  } catch {
    return redirectError("oauth_state_invalid");
  }

  if (!storedState || storedState !== state) {
    return redirectError("oauth_state_invalid");
  }

  // Exchange authorization code for access token
  const redirectUri = `${origin}/api/auth/google/callback`;
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.googleClientId,
      client_secret: config.googleClientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return redirectError("oauth_failed");
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return redirectError("oauth_failed");
  }

  // Fetch verified OIDC userinfo
  const infoRes = await fetch(
    "https://openidconnect.googleapis.com/v1/userinfo",
    {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    }
  );
  if (!infoRes.ok) {
    return redirectError("oauth_failed");
  }

  const profile = (await infoRes.json()) as GoogleUserInfo;
  const email = (profile.email || "").trim().toLowerCase();

  // 1. Verify email is verified by Google
  if (!email || profile.email_verified !== true) {
    await logActivity({
      action: "auth.login.rejected",
      metadata: { email, reason: "email_unverified", provider: "google" },
      reqHeaders: req.headers,
    });
    return redirectError("email_unverified");
  }

  // 2. Strictly verify school email domain on the backend
  if (!isAllowedSchoolEmail(email)) {
    await logActivity({
      action: "auth.login.rejected",
      metadata: {
        email,
        hd: profile.hd || null,
        reason: "domain_mismatch",
        provider: "google",
      },
      reqHeaders: req.headers,
    });
    return redirectError("domain_mismatch");
  }

  // 3. Upsert user in PostgreSQL
  const existingRows = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  let user = existingRows[0];

  const isInitialAdmin = config.initialAdminEmails.includes(email);

  if (!user) {
    const inserted = await db
      .insert(users)
      .values({
        email,
        name: profile.name?.trim() || email.split("@")[0],
        avatarUrl: profile.picture || null,
        role: isInitialAdmin ? "admin" : "student",
        authProvider: "google",
        providerId: profile.sub,
        emailVerified: true,
        isActive: true,
      })
      .returning();
    user = inserted[0];
  } else {
    if (!user.isActive) {
      await logActivity({
        userId: user.id,
        action: "auth.login.rejected",
        metadata: { email, reason: "account_disabled", provider: "google" },
        reqHeaders: req.headers,
      });
      return redirectError("account_disabled");
    }
    const updated = await db
      .update(users)
      .set({
        name: profile.name?.trim() || user.name,
        avatarUrl: profile.picture || user.avatarUrl,
        providerId: profile.sub,
        emailVerified: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();
    user = updated[0];
  }

  const { rawToken, expiresAt } = await createSessionRecord(user.id, req.headers);
  await logActivity({
    userId: user.id,
    action: "auth.login.google",
    targetType: "user",
    targetId: user.id,
    reqHeaders: req.headers,
  });

  const res = NextResponse.redirect(new URL(nextPath, origin), 302);
  res.cookies.set("oauth_state", "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(req.headers),
    path: "/",
    maxAge: 0,
  });
  attachSessionCookie(res, rawToken, expiresAt, req.headers);
  return res;
}
