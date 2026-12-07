import { NextRequest, NextResponse } from "next/server";
import {
  guardSameOriginMutation,
  resolveRequestSession,
} from "../../../lib/auth-server";
import {
  attachRateLimitHeaders,
  enforceRequestRateLimit,
  RATE_LIMIT_PROFILES,
} from "../../../lib/rate-limit";
import {
  getVapidKeys,
  isAllowedWebPushEndpoint,
  listPushSubscriptions,
  removePushSubscription,
  savePushSubscription,
} from "../../../lib/web-push-server";

export async function GET(request: NextRequest) {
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

  const { publicKey } = getVapidKeys();
  const subs = await listPushSubscriptions();
  const mySubs = subs.filter(
    (s) => s.userEmail === session.email.toLowerCase()
  );

  return attachRateLimitHeaders(
    NextResponse.json({
      ok: true,
      publicKey,
      deviceSubscriptions: mySubs.length,
      totalPlantSubscriptions: subs.length,
    }),
    result
  );
}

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
  const subscription = body?.subscription || body;
  const endpoint = String(subscription?.endpoint || "").trim();
  const p256dh = String(subscription?.keys?.p256dh || "").trim();
  const auth = String(subscription?.keys?.auth || "").trim();

  if (!endpoint || !p256dh || !auth || !isAllowedWebPushEndpoint(endpoint)) {
    return attachRateLimitHeaders(
      NextResponse.json(
        {
          ok: false,
          error:
            "Valid W3C HTTPS PushSubscription endpoint with p256dh and auth keys is required.",
        },
        { status: 400 }
      ),
      result
    );
  }

  const saved = await savePushSubscription({
    endpoint,
    p256dh,
    auth,
    userEmail: session.email,
    userName: session.name,
    accessTier: session.accessTier,
    artisanRole: session.role,
    userAgent: (request.headers.get("user-agent") || "").slice(0, 160),
  });

  return attachRateLimitHeaders(
    NextResponse.json({
      ok: true,
      subscriptionId: saved.id,
      message: "Push notifications enabled for this station.",
    }),
    result
  );
}

export async function DELETE(request: NextRequest) {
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
  const endpoint = String(body?.endpoint || "").trim();
  if (!endpoint) {
    return attachRateLimitHeaders(
      NextResponse.json(
        { ok: false, error: "Subscription endpoint is required." },
        { status: 400 }
      ),
      result
    );
  }

  await removePushSubscription(endpoint);
  return attachRateLimitHeaders(
    NextResponse.json({
      ok: true,
      message: "Push notifications disabled on this device.",
    }),
    result
  );
}
