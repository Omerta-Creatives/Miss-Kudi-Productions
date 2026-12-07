import { NextRequest, NextResponse } from "next/server";
import {
  guardSameOriginMutation,
  resolveRequestSession,
} from "../../../lib/auth-server";
import { UserAccessTier } from "../../../lib/production-os";
import {
  attachRateLimitHeaders,
  enforceRequestRateLimit,
  RATE_LIMIT_PROFILES,
} from "../../../lib/rate-limit";
import { recordAndDispatchNotification } from "../../../lib/web-push-server";

export async function POST(request: NextRequest) {
  const originBlocked = guardSameOriginMutation(request);
  if (originBlocked) return originBlocked;

  const { blocked, result } = enforceRequestRateLimit(
    request,
    RATE_LIMIT_PROFILES.pushAction
  );
  if (blocked) return blocked;

  const session = await resolveRequestSession(request);
  if (!session) {
    return attachRateLimitHeaders(
      NextResponse.json(
        { ok: false, error: "Staff or Admin authentication required." },
        { status: 401 }
      ),
      result
    );
  }

  const body = await request.json().catch(() => ({}));
  const mode = String(body?.mode || "test");

  if (mode === "test") {
    const targetUrl =
      session.accessTier === "superadmin"
        ? "/superadmin"
        : session.accessTier === "admin"
        ? "/workspace"
        : "/dashboard";

    const dispatched = await recordAndDispatchNotification({
      title: "Surulere Station Push Active",
      body: `Test alert verified for ${session.name} (${session.station}). Real-time production handoffs and offline sync alerts are live.`,
      category: "sync_status",
      priority: "normal",
      url: targetUrl,
      actorName: session.name,
      onlyEmail: session.email,
      targetTiers: [session.accessTier],
    });

    return attachRateLimitHeaders(
      NextResponse.json({
        ok: true,
        mode: "test",
        attempted: dispatched.attempted,
        delivered: dispatched.delivered,
        notification: dispatched.notification,
      }),
      result
    );
  }

  // Floor broadcast requires admin or superadmin privileges
  if (session.accessTier !== "admin" && session.accessTier !== "superadmin") {
    return attachRateLimitHeaders(
      NextResponse.json(
        {
          ok: false,
          error: "Only Plant Admins and Superadmin HQ can broadcast floor alerts.",
        },
        { status: 403 }
      ),
      result
    );
  }

  const title = String(body?.title || "Surulere Floor Dispatch")
    .trim()
    .slice(0, 90);
  const message = String(body?.body || "").trim().slice(0, 280);
  if (!message) {
    return attachRateLimitHeaders(
      NextResponse.json(
        { ok: false, error: "Broadcast message body is required." },
        { status: 400 }
      ),
      result
    );
  }

  const audience = String(body?.audience || "all");
  const targetTiers: UserAccessTier[] =
    audience === "staff"
      ? ["staff"]
      : audience === "admin"
      ? ["superadmin", "admin"]
      : ["superadmin", "admin", "staff"];

  const priority = body?.priority === "high" ? "high" : "normal";
  const rawUrl = String(body?.url || "/dashboard").trim();
  const url =
    rawUrl.startsWith("/") && !rawUrl.startsWith("//") ? rawUrl : "/dashboard";

  const dispatched = await recordAndDispatchNotification({
    title,
    body: message,
    category: "floor_broadcast",
    priority,
    url,
    actorName: session.name,
    targetTiers,
  });

  return attachRateLimitHeaders(
    NextResponse.json({
      ok: true,
      mode: "broadcast",
      attempted: dispatched.attempted,
      delivered: dispatched.delivered,
      notification: dispatched.notification,
    }),
    result
  );
}
