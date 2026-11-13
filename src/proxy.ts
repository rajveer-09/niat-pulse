// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { type NextRequest, NextResponse } from "next/server";

import { signInMisconfigured, signInSecret } from "@/server/auth/signin-path";

/**
 * Optimistic routing only (the real session check is in the /app layout, against the database).
 * Nothing here tells a visitor that a sign-in exists:
 * - /s/<SIGNIN_PATH> shows the sign-in page; /signin itself is "not found" once that's set
 * - /app without a session cookie → "not found" (not a redirect to sign in)
 * - / with a session cookie → the signed-in app (/?pick=1 shows the chooser: the team's
 *   "Student view", user 13 Nov 2026)
 * - / with a saved campus → that campus's calendar (/?pick=1 shows the chooser anyway)
 * - /c/<old share link>/… → the same page at the plain address (old pages without a campus then
 *   go to the chooser)
 */
const SESSION_COOKIE = "cap_session"; // keep in sync with server/auth/session.ts
const CAMPUS_COOKIE = "niat_campus"; // keep in sync with features/calendar/campus-link.ts
const SLUG = /^[a-z0-9-]{1,80}$/;

/** Renders the app's "not found" page with a 404, keeping the address the visitor typed. */
const notFound = (request: NextRequest) =>
  NextResponse.rewrite(new URL("/_hidden-not-found", request.url), { status: 404 });

export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has(SESSION_COOKIE);
  const { pathname } = request.nextUrl;
  const secret = signInSecret();

  // Old share links still work: /c/<token>/month?uni=x → /month?uni=x
  if (pathname.startsWith("/c/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.replace(/^\/c\/[^/]+/, "") || "/";
    return NextResponse.redirect(url, 308);
  }
  // A SIGNIN_PATH that breaks the rule closes sign-in (never falls back to an open /signin)
  if (signInMisconfigured() && (pathname.startsWith("/s/") || pathname === "/signin"))
    return notFound(request);
  if (pathname.startsWith("/s/")) {
    if (!secret || pathname !== `/s/${secret}`) return notFound(request);
    const url = request.nextUrl.clone();
    url.pathname = "/signin";
    return NextResponse.rewrite(url);
  }
  if (pathname === "/signin" && secret) return notFound(request);
  if (pathname.startsWith("/app") && !hasSession) return notFound(request);
  if (pathname === "/" && hasSession && !request.nextUrl.searchParams.has("pick")) {
    const url = request.nextUrl.clone();
    url.pathname = "/app";
    return NextResponse.redirect(url);
  }
  const campus = request.cookies.get(CAMPUS_COOKIE)?.value;
  if (
    pathname === "/" &&
    campus &&
    SLUG.test(campus) &&
    !request.nextUrl.searchParams.has("pick")
  ) {
    const url = request.nextUrl.clone();
    url.pathname = `/${campus}`;
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/app/:path*", "/signin", "/s/:path*", "/c/:path*"],
};
