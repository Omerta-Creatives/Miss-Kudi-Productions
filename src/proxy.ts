import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import {
  extractSessionTokenFromRequest,
  verifySessionToken,
} from "./app/lib/auth-server";
import {
  attachRateLimitHeaders,
  enforceRequestRateLimit,
  RATE_LIMIT_PROFILES,
} from "./app/lib/rate-limit";

const PROTECTED_PREFIXES = [
  "/superadmin",
  "/dashboard",
  "/workspace",
  "/tracker",
];

const isProd = process.env.NODE_ENV === "production";
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), geolocation=(), microphone=()"
  );
  response.headers.set(
    "Strict-Transport-Security",
    "max-age=63072000; includeSubDomains; preload"
  );
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Global per-IP API rate limit guard before individual route limiters
  if (pathname.startsWith("/api/")) {
    const { blocked, result } = enforceRequestRateLimit(
      request,
      RATE_LIMIT_PROFILES.apiGlobal
    );
    if (blocked) {
      return applySecurityHeaders(blocked);
    }
    const response = NextResponse.next();
    attachRateLimitHeaders(response, result);
    return applySecurityHeaders(response);
  }

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  // Cookie-only check in proxy per Better Auth Next.js 16 guidance (no DB query in proxy)
  const betterAuthCookie = getSessionCookie(request);
  const rawToken = extractSessionTokenFromRequest(request);
  const session = await verifySessionToken(rawToken);

  if (isProtected) {
    if (!betterAuthCookie && !session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", `${pathname}${search}`);
      loginUrl.searchParams.set("reason", "auth_required");
      return applySecurityHeaders(NextResponse.redirect(loginUrl));
    }

    // Strict RBAC tier gate: only verified superadmin sessions can enter /superadmin
    if (
      (pathname === "/superadmin" || pathname.startsWith("/superadmin/")) &&
      (!session || session.accessTier !== "superadmin")
    ) {
      const dashUrl = new URL("/dashboard", request.url);
      dashUrl.searchParams.set("notice", "superadmin_only");
      return applySecurityHeaders(NextResponse.redirect(dashUrl));
    }

    const requestHeaders = new Headers(request.headers);
    if (session) {
      requestHeaders.set("x-mkp-user-email", session.email);
      requestHeaders.set("x-mkp-access-tier", session.accessTier);
      requestHeaders.set("x-mkp-remember", session.rememberMe ? "1" : "0");
    }

    const response = NextResponse.next({
      request: { headers: requestHeaders },
    });
    return applySecurityHeaders(response);
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: [
    "/api/:path*",
    "/superadmin/:path*",
    "/dashboard/:path*",
    "/workspace/:path*",
    "/tracker/:path*",
    "/login",
    "/reset-password",
  ],
};
