import { NextRequest, NextResponse } from "next/server";
import {
  createResetOtpChallenge,
  ensureAuthSchema,
  guardSameOriginMutation,
  RESET_CODE_TTL_SECONDS,
} from "../../../lib/auth-server";
import {
  executeSqlQuery,
  getDatabaseConnectionString,
} from "../../../lib/database";
import { INITIAL_ARTISANS } from "../../../lib/production-os";
import {
  attachRateLimitHeaders,
  enforceRequestRateLimit,
  RATE_LIMIT_PROFILES,
} from "../../../lib/rate-limit";

export async function POST(request: NextRequest) {
  const blocked = guardSameOriginMutation(request);
  if (blocked) return blocked;

  const ipCheck = enforceRequestRateLimit(
    request,
    RATE_LIMIT_PROFILES.authRecoveryIp,
    undefined,
    "Too many password recovery requests. Please wait a few minutes before requesting another code."
  );
  if (ipCheck.blocked) return ipCheck.blocked;

  try {
    const body = await request.json();
    const cleanEmail = String(body.email || "")
      .trim()
      .toLowerCase();

    if (!cleanEmail || !cleanEmail.includes("@")) {
      return attachRateLimitHeaders(
        NextResponse.json(
          { ok: false, error: "Please enter a valid factory work email address." },
          { status: 400 }
        ),
        ipCheck.result
      );
    }

    const accountCheck = enforceRequestRateLimit(
      request,
      RATE_LIMIT_PROFILES.authRecoveryAccount,
      cleanEmail,
      "Too many verification codes requested for this email. Please wait 15 minutes before trying again."
    );
    if (accountCheck.blocked) return accountCheck.blocked;

    const resendApiKey = process.env.RESEND_API_KEY?.trim();
    const allowDevPreview =
      process.env.NODE_ENV === "development" &&
      process.env.ALLOW_DEV_OTP_PREVIEW === "true";

    if (!resendApiKey && !allowDevPreview) {
      return attachRateLimitHeaders(
        NextResponse.json(
          {
            ok: false,
            error:
              "Automated recovery email delivery is not configured. Please contact your Plant Admin or Superadmin HQ to rotate your password.",
          },
          { status: 503 }
        ),
        accountCheck.result
      );
    }

    let accountExists = INITIAL_ARTISANS.some(
      (a) => a.email.toLowerCase() === cleanEmail
    );
    let accountName =
      INITIAL_ARTISANS.find((a) => a.email.toLowerCase() === cleanEmail)?.name ||
      "Factory Operator";

    if (getDatabaseConnectionString()) {
      try {
        await ensureAuthSchema();
        const { rows } = await executeSqlQuery<{ id: string; name: string }>(
          `SELECT id, name FROM staff_users WHERE LOWER(email) = $1 LIMIT 1`,
          [cleanEmail]
        );
        if (rows.length > 0) {
          accountExists = true;
          accountName = rows[0].name;
        }
      } catch {
        // Fallback to seeded roster check
      }
    }

    // Uniform response when account does not exist to prevent account enumeration
    if (!accountExists) {
      return attachRateLimitHeaders(
        NextResponse.json({
          ok: true,
          email: cleanEmail,
          expiresInMinutes: Math.round(RESET_CODE_TTL_SECONDS / 60),
          message:
            "If a provisioned factory account matches that email, a 6-digit verification code has been dispatched.",
        }),
        accountCheck.result
      );
    }

    const { code, codeHash, expiresAtMs, resetChallenge } =
      await createResetOtpChallenge(cleanEmail);
    const expiresAtIso = new Date(expiresAtMs).toISOString();

    if (getDatabaseConnectionString()) {
      try {
        await ensureAuthSchema();
        await executeSqlQuery(
          `UPDATE password_reset_tokens SET used_at = NOW() WHERE email = $1 AND used_at IS NULL`,
          [cleanEmail]
        );
        await executeSqlQuery(
          `INSERT INTO password_reset_tokens (id, email, code_hash, expires_at)
           VALUES ($1, $2, $3, $4)`,
          [
            `rst-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            cleanEmail,
            codeHash,
            expiresAtIso,
          ]
        );
        await executeSqlQuery(
          `INSERT INTO factory_audit_logs (id, action, actor, role, target_ref, summary)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [
            `aud-${Date.now()}`,
            "auth.password_reset_requested",
            accountName,
            "Identity Recovery",
            cleanEmail,
            `Issued 15-minute 6-digit password reset verification code for ${cleanEmail}.`,
          ]
        );
      } catch {
        // Logged best-effort
      }
    }

    let hostDomain = "localhost";
    try {
      hostDomain = new URL(request.url).hostname || "localhost";
    } catch {
      hostDomain = "localhost";
    }

    const originBoundMessage = `Your Miss Kudi Productions verification code is ${code}. Valid for 15 minutes.\n\n@${hostDomain} #${code}`;

    if (resendApiKey) {
      const fromAddress =
        process.env.RESEND_FROM_EMAIL?.trim() ||
        "Miss Kuddy Operations <no-reply@misskuddy.com>";
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [cleanEmail],
          subject: "Miss Kuddy Operations — Password Reset Code",
          text: originBoundMessage,
        }),
        signal: AbortSignal.timeout(6000),
      }).catch(() => {});
    }

    return attachRateLimitHeaders(
      NextResponse.json({
        ok: true,
        email: cleanEmail,
        expiresInMinutes: Math.round(RESET_CODE_TTL_SECONDS / 60),
        expiresAt: expiresAtIso,
        ...(allowDevPreview && !getDatabaseConnectionString()
          ? { resetChallenge }
          : {}),
        message:
          "If a provisioned factory account matches that email, a 6-digit verification code has been dispatched.",
        ...(allowDevPreview
          ? {
              dispatchPreview: {
                otpCode: code,
                originBoundSmsSample: originBoundMessage,
              },
            }
          : {}),
      }),
      accountCheck.result
    );
  } catch {
    return attachRateLimitHeaders(
      NextResponse.json(
        {
          ok: false,
          error: "Unable to process password recovery request.",
        },
        { status: 500 }
      ),
      ipCheck.result
    );
  }
}
