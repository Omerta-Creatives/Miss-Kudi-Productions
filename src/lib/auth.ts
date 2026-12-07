import crypto from "node:crypto";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { Pool } from "pg";
import {
  executeSqlQuery,
  getDatabaseConnectionString,
} from "@/app/lib/database";

function resolveBetterAuthSecret(): string {
  const candidates = [
    process.env.BETTER_AUTH_SECRET?.trim(),
    process.env.AUTH_SECRET?.trim(),
    process.env.AUTH_SESSION_SECRET?.trim(),
  ];
  for (const c of candidates) {
    if (c && c.length >= 32) {
      return c;
    }
  }

  const dbConn = getDatabaseConnectionString();
  if (dbConn && dbConn.length >= 16) {
    return crypto
      .createHash("sha256")
      .update(`mkp-better-auth-v1:${dbConn}`)
      .digest("hex");
  }

  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
  if (process.env.NODE_ENV === "production" && !isBuildPhase) {
    throw new Error(
      "CRITICAL: BETTER_AUTH_SECRET (minimum 32 chars) must be configured in production."
    );
  }

  return "mkp-local-dev-only-better-auth-secret-key-not-for-prod";
}

function resolveTrustedOrigins(): string[] {
  const origins = new Set<string>();
  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:3000");
  }
  const explicitBase = process.env.BETTER_AUTH_URL?.trim();
  if (explicitBase) {
    try {
      origins.add(new URL(explicitBase).origin);
    } catch {
      // Ignore malformed URL
    }
  }
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    origins.add(
      vercelUrl.startsWith("http") ? vercelUrl : `https://${vercelUrl}`
    );
  }
  const vercelProdUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProdUrl) {
    origins.add(
      vercelProdUrl.startsWith("http")
        ? vercelProdUrl
        : `https://${vercelProdUrl}`
    );
  }
  return Array.from(origins);
}

const globalBetterAuth = globalThis as unknown as {
  __mkpPgPool?: Pool;
  __mkpBetterAuthSchemaReady?: boolean;
};

function getPgPool(): Pool | undefined {
  const conn = getDatabaseConnectionString();
  if (!conn) return undefined;
  if (!globalBetterAuth.__mkpPgPool) {
    globalBetterAuth.__mkpPgPool = new Pool({
      connectionString: conn,
      max: 5,
    });
  }
  return globalBetterAuth.__mkpPgPool;
}

const pgPool = getPgPool();

export const auth = betterAuth({
  secret: resolveBetterAuthSecret(),
  ...(process.env.BETTER_AUTH_URL?.trim()
    ? { baseURL: process.env.BETTER_AUTH_URL.trim() }
    : {}),
  ...(pgPool ? { database: pgPool } : {}),
  trustedOrigins: resolveTrustedOrigins(),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  user: {
    additionalFields: {
      accessTier: {
        type: "string",
        required: false,
        defaultValue: "staff",
        input: false,
      },
      artisanRole: {
        type: "string",
        required: false,
        defaultValue: "tailor",
        input: false,
      },
      branchId: {
        type: "string",
        required: false,
        defaultValue: "br-surulere",
        input: false,
      },
      branchName: {
        type: "string",
        required: false,
        defaultValue: "Surulere Production Plant",
        input: false,
      },
      station: {
        type: "string",
        required: false,
        defaultValue: "Main Factory Floor, Surulere",
        input: false,
      },
      specialty: {
        type: "string",
        required: false,
        defaultValue: "Garment Operations",
        input: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
  plugins: [nextCookies()],
});

/**
 * Ensures Better Auth core tables ("user", "session", "account", "verification")
 * exist in PostgreSQL when DATABASE_URL is configured.
 */
export async function ensureBetterAuthTables(): Promise<void> {
  if (!getDatabaseConnectionString() || globalBetterAuth.__mkpBetterAuthSchemaReady) {
    return;
  }

  const statements = [
    `CREATE TABLE IF NOT EXISTS "user" (
      "id" TEXT PRIMARY KEY,
      "name" TEXT NOT NULL,
      "email" TEXT NOT NULL UNIQUE,
      "emailVerified" BOOLEAN NOT NULL DEFAULT FALSE,
      "image" TEXT,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "accessTier" TEXT DEFAULT 'staff',
      "artisanRole" TEXT DEFAULT 'tailor',
      "branchId" TEXT DEFAULT 'br-surulere',
      "branchName" TEXT DEFAULT 'Surulere Production Plant',
      "station" TEXT DEFAULT 'Main Factory Floor, Surulere',
      "specialty" TEXT DEFAULT 'Garment Operations'
    )`,
    `CREATE TABLE IF NOT EXISTS "session" (
      "id" TEXT PRIMARY KEY,
      "expiresAt" TIMESTAMPTZ NOT NULL,
      "token" TEXT NOT NULL UNIQUE,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "ipAddress" TEXT,
      "userAgent" TEXT,
      "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS "account" (
      "id" TEXT PRIMARY KEY,
      "accountId" TEXT NOT NULL,
      "providerId" TEXT NOT NULL,
      "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
      "accessToken" TEXT,
      "refreshToken" TEXT,
      "idToken" TEXT,
      "accessTokenExpiresAt" TIMESTAMPTZ,
      "refreshTokenExpiresAt" TIMESTAMPTZ,
      "scope" TEXT,
      "password" TEXT,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS "verification" (
      "id" TEXT PRIMARY KEY,
      "identifier" TEXT NOT NULL,
      "value" TEXT NOT NULL,
      "expiresAt" TIMESTAMPTZ NOT NULL,
      "createdAt" TIMESTAMPTZ DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ DEFAULT NOW()
    )`,
  ];

  try {
    for (const sql of statements) {
      await executeSqlQuery(sql);
    }
    globalBetterAuth.__mkpBetterAuthSchemaReady = true;
  } catch {
    // Non-fatal if DB is temporarily unreachable
  }
}
