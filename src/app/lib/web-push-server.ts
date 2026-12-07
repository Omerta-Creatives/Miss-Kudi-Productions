import crypto from "node:crypto";
import { executeSqlQuery, getDatabaseConnectionString } from "./database";
import { UserAccessTier } from "./production-os";
import { FloorNotificationItem, NotificationCategory } from "./offline-db";

export interface StoredPushSubscription {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userEmail: string;
  userName: string;
  accessTier: UserAccessTier;
  artisanRole: string;
  userAgent: string;
  createdAt: string;
  updatedAt: string;
}

export interface PushPayloadMessage {
  id: string;
  title: string;
  body: string;
  category: NotificationCategory;
  priority: "normal" | "high";
  url: string;
  jobCode?: string;
  actorName?: string;
  createdAt: string;
}

interface CachedVapidKeys {
  publicKey: string;
  privateKey: crypto.KeyObject;
  subject: string;
}

// P-256 curve order n
const P256_ORDER = BigInt(
  "0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551"
);

const globalPushState = globalThis as unknown as {
  __mkpVapidCache?: CachedVapidKeys;
  __mkpPushSubs?: Map<string, StoredPushSubscription>;
  __mkpServerNotifications?: FloorNotificationItem[];
  __mkpPushTablesEnsured?: boolean;
};

function getMemorySubscriptions(): Map<string, StoredPushSubscription> {
  if (!globalPushState.__mkpPushSubs) {
    globalPushState.__mkpPushSubs = new Map();
  }
  return globalPushState.__mkpPushSubs;
}

export function getMemoryNotifications(): FloorNotificationItem[] {
  if (!globalPushState.__mkpServerNotifications) {
    globalPushState.__mkpServerNotifications = [];
  }
  return globalPushState.__mkpServerNotifications;
}

function toBase64Url(buf: Buffer | Uint8Array): string {
  return Buffer.from(buf)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(b64url: string): Buffer {
  const clean = b64url.trim().replace(/-/g, "+").replace(/_/g, "/");
  const pad = clean + "===".slice((clean.length + 3) % 4);
  return Buffer.from(pad, "base64");
}

/**
 * Deterministically derives or loads P-256 VAPID keys so cold starts on serverless
 * instances always sign with a consistent applicationServerKey.
 */
export function getVapidKeys(): CachedVapidKeys {
  if (globalPushState.__mkpVapidCache) {
    return globalPushState.__mkpVapidCache;
  }

  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:misskudy@gmail.com";
  const envPub =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ||
    process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();

  if (envPub && envPriv) {
    try {
      const pubBytes = fromBase64Url(envPub);
      const privBytes = fromBase64Url(envPriv);
      if (pubBytes.length === 65 && pubBytes[0] === 0x04 && privBytes.length === 32) {
        const x = toBase64Url(pubBytes.subarray(1, 33));
        const y = toBase64Url(pubBytes.subarray(33, 65));
        const d = toBase64Url(privBytes);
        const privateKey = crypto.createPrivateKey({
          key: { kty: "EC", crv: "P-256", x, y, d },
          format: "jwk",
        });
        globalPushState.__mkpVapidCache = {
          publicKey: toBase64Url(pubBytes),
          privateKey,
          subject,
        };
        return globalPushState.__mkpVapidCache;
      }
    } catch {
      // Fall back to deterministic derivation if env keys are malformed
    }
  }

  const seedSecret =
    process.env.BETTER_AUTH_SECRET?.trim() ||
    process.env.AUTH_SECRET?.trim() ||
    process.env.AUTH_SESSION_SECRET?.trim() ||
    getDatabaseConnectionString() ||
    "mkp-local-dev-only-vapid-seed";

  const hash = crypto
    .createHash("sha256")
    .update(`mkp-vapid-p256-v1:${seedSecret}`)
    .digest();

  // Map hash into [1, P256_ORDER - 1]
  const scalarBigInt = (BigInt(`0x${hash.toString("hex")}`) % (P256_ORDER - BigInt(1))) + BigInt(1);
  const privScalarHex = scalarBigInt.toString(16).padStart(64, "0");
  const privBytes = Buffer.from(privScalarHex, "hex");

  const ecdh = crypto.createECDH("prime256v1");
  ecdh.setPrivateKey(privBytes);
  const pubUncompressed = ecdh.getPublicKey(); // 65 bytes: 0x04 || X (32) || Y (32)

  const x = toBase64Url(pubUncompressed.subarray(1, 33));
  const y = toBase64Url(pubUncompressed.subarray(33, 65));
  const d = toBase64Url(privBytes);

  const privateKey = crypto.createPrivateKey({
    key: { kty: "EC", crv: "P-256", x, y, d },
    format: "jwk",
  });

  globalPushState.__mkpVapidCache = {
    publicKey: toBase64Url(pubUncompressed),
    privateKey,
    subject,
  };
  return globalPushState.__mkpVapidCache;
}

function createVapidAuthorizationHeader(endpoint: string): string {
  const { publicKey, privateKey, subject } = getVapidKeys();
  const url = new URL(endpoint);
  const audience = `${url.protocol}//${url.host}`;
  const exp = Math.floor(Date.now() / 1000) + 12 * 60 * 60;

  const headerB64 = toBase64Url(
    Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" }), "utf8")
  );
  const payloadB64 = toBase64Url(
    Buffer.from(JSON.stringify({ aud: audience, exp, sub: subject }), "utf8")
  );
  const signingInput = `${headerB64}.${payloadB64}`;

  const signature = crypto.sign("sha256", Buffer.from(signingInput, "utf8"), {
    key: privateKey,
    dsaEncoding: "ieee-p1363",
  });

  const jwt = `${signingInput}.${toBase64Url(signature)}`;
  return `vapid t=${jwt}, k=${publicKey}`;
}

/**
 * Encrypts a UTF-8 push payload per RFC 8291 (`aes128gcm` Web Push Encryption).
 */
export function encryptWebPushPayload(
  plaintext: string,
  p256dhB64Url: string,
  authB64Url: string
): Buffer {
  const uaPublic = fromBase64Url(p256dhB64Url);
  const authSecret = fromBase64Url(authB64Url);

  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error("Invalid subscriber P-256 public key (p256dh).");
  }
  if (authSecret.length < 16) {
    throw new Error("Invalid subscriber auth secret.");
  }

  const serverEcdh = crypto.createECDH("prime256v1");
  const asPublic = serverEcdh.generateKeys(); // 65-byte uncompressed public key
  const sharedSecret = serverEcdh.computeSecret(uaPublic);
  const salt = crypto.randomBytes(16);

  const keyInfo = Buffer.concat([
    Buffer.from("WebPush: info\0", "utf8"),
    uaPublic,
    asPublic,
  ]);
  const ikm = Buffer.from(
    crypto.hkdfSync("sha256", sharedSecret, authSecret, keyInfo, 32)
  );

  const cekInfo = Buffer.from("Content-Encoding: aes128gcm\0", "utf8");
  const cek = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, cekInfo, 16));

  const nonceInfo = Buffer.from("Content-Encoding: nonce\0", "utf8");
  const nonce = Buffer.from(
    crypto.hkdfSync("sha256", ikm, salt, nonceInfo, 12)
  );

  // Append single-record padding delimiter 0x02 per RFC 8188 / RFC 8291
  const paddedRecord = Buffer.concat([
    Buffer.from(plaintext, "utf8"),
    Buffer.from([0x02]),
  ]);

  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const ciphertext = Buffer.concat([
    cipher.update(paddedRecord),
    cipher.final(),
    cipher.getAuthTag(),
  ]);

  // 86-byte aes128gcm header: salt (16) || rs=4096 (4) || idlen=65 (1) || keyid=asPublic (65)
  const rsBuf = Buffer.alloc(4);
  rsBuf.writeUInt32BE(4096, 0);
  const idLenBuf = Buffer.from([asPublic.length]);

  return Buffer.concat([salt, rsBuf, idLenBuf, asPublic, ciphertext]);
}

export async function ensurePushAndSyncTables(): Promise<void> {
  if (!getDatabaseConnectionString() || globalPushState.__mkpPushTablesEnsured) {
    return;
  }
  try {
    await executeSqlQuery(`
      CREATE TABLE IF NOT EXISTS push_subscriptions (
        id TEXT PRIMARY KEY,
        endpoint TEXT UNIQUE NOT NULL,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        user_email TEXT NOT NULL,
        user_name TEXT NOT NULL,
        access_tier TEXT NOT NULL DEFAULT 'staff',
        artisan_role TEXT NOT NULL DEFAULT 'tailor',
        user_agent TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await executeSqlQuery(`
      CREATE TABLE IF NOT EXISTS staff_notifications (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        category TEXT NOT NULL,
        priority TEXT NOT NULL DEFAULT 'normal',
        url TEXT NOT NULL DEFAULT '/dashboard',
        job_code TEXT,
        actor_name TEXT,
        target_tiers JSONB NOT NULL DEFAULT '["superadmin","admin","staff"]'::jsonb,
        target_roles JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await executeSqlQuery(`
      CREATE TABLE IF NOT EXISTS client_invoices (
        id TEXT PRIMARY KEY,
        invoice_number TEXT UNIQUE NOT NULL,
        job_code TEXT,
        branch_id TEXT,
        payload JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await executeSqlQuery(`
      CREATE TABLE IF NOT EXISTS payment_receipts (
        id TEXT PRIMARY KEY,
        receipt_number TEXT UNIQUE NOT NULL,
        invoice_id TEXT NOT NULL,
        payload JSONB NOT NULL,
        paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    globalPushState.__mkpPushTablesEnsured = true;
  } catch {
    // Allow hybrid in-memory fallback if DB user lacks DDL privileges temporarily
  }
}

export async function savePushSubscription(
  sub: Omit<StoredPushSubscription, "id" | "createdAt" | "updatedAt">
): Promise<StoredPushSubscription> {
  const now = new Date().toISOString();
  const id = `psub-${crypto
    .createHash("sha256")
    .update(sub.endpoint)
    .digest("hex")
    .slice(0, 20)}`;

  const record: StoredPushSubscription = {
    id,
    ...sub,
    userEmail: sub.userEmail.toLowerCase(),
    createdAt: now,
    updatedAt: now,
  };

  getMemorySubscriptions().set(sub.endpoint, record);

  if (getDatabaseConnectionString()) {
    await ensurePushAndSyncTables();
    await executeSqlQuery(
      `INSERT INTO push_subscriptions (
        id, endpoint, p256dh, auth, user_email, user_name, access_tier, artisan_role, user_agent, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
      ON CONFLICT (endpoint) DO UPDATE SET
        p256dh = EXCLUDED.p256dh,
        auth = EXCLUDED.auth,
        user_email = EXCLUDED.user_email,
        user_name = EXCLUDED.user_name,
        access_tier = EXCLUDED.access_tier,
        artisan_role = EXCLUDED.artisan_role,
        user_agent = EXCLUDED.user_agent,
        updated_at = NOW()`,
      [
        record.id,
        record.endpoint,
        record.p256dh,
        record.auth,
        record.userEmail,
        record.userName,
        record.accessTier,
        record.artisanRole,
        record.userAgent,
      ]
    ).catch(() => {});
  }

  return record;
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  getMemorySubscriptions().delete(endpoint);
  if (getDatabaseConnectionString()) {
    await ensurePushAndSyncTables();
    await executeSqlQuery(
      `DELETE FROM push_subscriptions WHERE endpoint = $1`,
      [endpoint]
    ).catch(() => {});
  }
}

export async function listPushSubscriptions(): Promise<StoredPushSubscription[]> {
  const mem = getMemorySubscriptions();
  if (getDatabaseConnectionString()) {
    try {
      await ensurePushAndSyncTables();
      const { rows } = await executeSqlQuery<Record<string, any>>(
        `SELECT * FROM push_subscriptions ORDER BY updated_at DESC LIMIT 300`
      );
      for (const r of rows) {
        const mapped: StoredPushSubscription = {
          id: String(r.id),
          endpoint: String(r.endpoint),
          p256dh: String(r.p256dh),
          auth: String(r.auth),
          userEmail: String(r.user_email).toLowerCase(),
          userName: String(r.user_name),
          accessTier: (r.access_tier as UserAccessTier) || "staff",
          artisanRole: String(r.artisan_role || "tailor"),
          userAgent: String(r.user_agent || ""),
          createdAt: String(r.created_at || new Date().toISOString()),
          updatedAt: String(r.updated_at || new Date().toISOString()),
        };
        mem.set(mapped.endpoint, mapped);
      }
    } catch {
      // Fall back to in-memory subscriptions
    }
  }
  return Array.from(mem.values());
}

const ALLOWED_PUSH_HOST_SUFFIXES = [
  "fcm.googleapis.com",
  "android.googleapis.com",
  ".push.services.mozilla.com",
  "updates.push.services.mozilla.com",
  ".push.apple.com",
  ".notify.windows.com",
  ".wns.windows.com",
  ".push.samsungosp.com",
];

/**
 * Validates that a Web Push subscription endpoint targets a trusted W3C browser
 * push relay over HTTPS (port 443) and blocks SSRF against internal/arbitrary hosts.
 */
export function isAllowedWebPushEndpoint(rawEndpoint: string): boolean {
  if (!rawEndpoint || rawEndpoint.length > 2048) return false;
  try {
    const parsed = new URL(rawEndpoint);
    if (parsed.protocol !== "https:") return false;
    if (parsed.port && parsed.port !== "443") return false;
    if (parsed.username || parsed.password) return false;

    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.includes(":") ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host)
    ) {
      return false;
    }

    return ALLOWED_PUSH_HOST_SUFFIXES.some((allowed) =>
      allowed.startsWith(".") ? host.endsWith(allowed) : host === allowed
    );
  } catch {
    return false;
  }
}

export async function sendWebPushToSubscription(
  sub: StoredPushSubscription,
  payload: PushPayloadMessage
): Promise<{ ok: boolean; status: number }> {
  if (!isAllowedWebPushEndpoint(sub.endpoint)) {
    await removePushSubscription(sub.endpoint);
    return { ok: false, status: 400 };
  }
  try {
    const encryptedBody = encryptWebPushPayload(
      JSON.stringify(payload),
      sub.p256dh,
      sub.auth
    );
    const authorization = createVapidAuthorizationHeader(sub.endpoint);

    const res = await fetch(sub.endpoint, {
      method: "POST",
      headers: {
        Authorization: authorization,
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        "Content-Length": String(encryptedBody.length),
        TTL: "86400",
        Urgency: payload.priority === "high" ? "high" : "normal",
      },
      body: new Uint8Array(encryptedBody),
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });

    if (res.status === 404 || res.status === 410) {
      await removePushSubscription(sub.endpoint);
    }

    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

export async function recordAndDispatchNotification(params: {
  id?: string;
  title: string;
  body: string;
  category: NotificationCategory;
  priority?: "normal" | "high";
  url?: string;
  jobCode?: string;
  actorName?: string;
  excludeEmail?: string;
  onlyEmail?: string;
  targetTiers?: UserAccessTier[];
  targetRoles?: string[];
}): Promise<{
  notification: FloorNotificationItem;
  attempted: number;
  delivered: number;
}> {
  const createdAt = new Date().toISOString();
  const targetTiers: UserAccessTier[] = params.targetTiers?.length
    ? params.targetTiers
    : ["superadmin", "admin", "staff"];

  const notification: FloorNotificationItem = {
    id:
      params.id ||
      `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: params.title,
    body: params.body,
    category: params.category,
    priority: params.priority || "normal",
    url: params.url || "/dashboard",
    jobCode: params.jobCode,
    actorName: params.actorName,
    targetTiers,
    targetRoles: params.targetRoles || [],
    read: false,
    createdAt,
  };

  // Store in memory feed (bounded to 150 most recent) when not a private single-user test
  if (!params.onlyEmail) {
    const feed = getMemoryNotifications();
    if (!feed.some((existing) => existing.id === notification.id)) {
      feed.unshift(notification);
      if (feed.length > 150) feed.length = 150;
    }

    if (getDatabaseConnectionString()) {
      await ensurePushAndSyncTables();
      await executeSqlQuery(
        `INSERT INTO staff_notifications (
          id, title, body, category, priority, url, job_code, actor_name, target_tiers, target_roles, created_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11)
        ON CONFLICT (id) DO NOTHING`,
        [
          notification.id,
          notification.title,
          notification.body,
          notification.category,
          notification.priority,
          notification.url,
          notification.jobCode || null,
          notification.actorName || null,
          JSON.stringify(targetTiers),
          JSON.stringify(params.targetRoles || []),
          createdAt,
        ]
      ).catch(() => {});
    }
  }

  const allSubs = await listPushSubscriptions();
  const matching = allSubs.filter((sub) => {
    if (params.onlyEmail) {
      return sub.userEmail === params.onlyEmail.toLowerCase();
    }
    if (
      params.excludeEmail &&
      sub.userEmail === params.excludeEmail.toLowerCase()
    ) {
      return false;
    }
    if (!targetTiers.includes(sub.accessTier)) {
      return false;
    }
    if (
      params.targetRoles &&
      params.targetRoles.length > 0 &&
      sub.accessTier === "staff" &&
      !params.targetRoles.includes(sub.artisanRole)
    ) {
      return false;
    }
    return true;
  });

  const payload: PushPayloadMessage = {
    id: notification.id,
    title: notification.title,
    body: notification.body,
    category: notification.category,
    priority: notification.priority,
    url: notification.url,
    jobCode: notification.jobCode,
    actorName: notification.actorName,
    createdAt: notification.createdAt,
  };

  const results = await Promise.all(
    matching.map((sub) => sendWebPushToSubscription(sub, payload))
  );
  const delivered = results.filter((r) => r.ok).length;

  return {
    notification,
    attempted: matching.length,
    delivered,
  };
}

export async function listRecentServerNotifications(params: {
  accessTier: UserAccessTier;
  artisanRole?: string;
  since?: string;
}): Promise<FloorNotificationItem[]> {
  const feed = [...getMemoryNotifications()];

  if (getDatabaseConnectionString()) {
    try {
      await ensurePushAndSyncTables();
      const { rows } = await executeSqlQuery<Record<string, any>>(
        `SELECT * FROM staff_notifications ORDER BY created_at DESC LIMIT 60`
      );
      const seen = new Set(feed.map((f) => f.id));
      for (const r of rows) {
        const id = String(r.id);
        if (seen.has(id)) continue;
        seen.add(id);
        feed.push({
          id,
          title: String(r.title),
          body: String(r.body),
          category: (r.category as NotificationCategory) || "stage_handoff",
          priority: r.priority === "high" ? "high" : "normal",
          url: String(r.url || "/dashboard"),
          jobCode: r.job_code ? String(r.job_code) : undefined,
          actorName: r.actor_name ? String(r.actor_name) : undefined,
          targetTiers: Array.isArray(r.target_tiers)
            ? r.target_tiers
            : typeof r.target_tiers === "string"
            ? JSON.parse(r.target_tiers)
            : ["superadmin", "admin", "staff"],
          targetRoles: Array.isArray(r.target_roles)
            ? r.target_roles
            : typeof r.target_roles === "string"
            ? JSON.parse(r.target_roles)
            : [],
          read: false,
          createdAt:
            r.created_at instanceof Date
              ? r.created_at.toISOString()
              : String(r.created_at || new Date().toISOString()),
        });
      }
    } catch {
      // Keep in-memory feed
    }
  }

  return feed
    .filter((item) => {
      if (params.since && item.createdAt <= params.since) {
        return false;
      }
      if (
        item.targetTiers &&
        item.targetTiers.length > 0 &&
        !item.targetTiers.includes(params.accessTier)
      ) {
        return false;
      }
      if (
        params.accessTier === "staff" &&
        params.artisanRole &&
        item.targetRoles &&
        item.targetRoles.length > 0 &&
        !item.targetRoles.includes(params.artisanRole)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 50);
}
