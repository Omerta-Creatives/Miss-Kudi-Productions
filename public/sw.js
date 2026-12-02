/* eslint-disable no-restricted-globals */
/**
 * Miss Kuddy Global Resources Enterprises Ltd — Offline-First Service Worker
 * Handles console shell caching, IndexedDB Background Sync, and Web Push alerts.
 */

const CACHE_VERSION = "mkp-console-v1";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const PAGES_CACHE = `${CACHE_VERSION}-pages`;
const API_CACHE = `${CACHE_VERSION}-api`;

const IDB_NAME = "mkp_offline_db";
const IDB_VERSION = 1;
const REALTIME_CHANNEL = "mkp-realtime";

const PRECACHE_ASSETS = [
  "/manifest.webmanifest",
  "/images/mk-logo-transparent.png",
  "/images/mk-logo-light.png",
  "/images/mk-apple-icon.png",
  "/images/mk-logo.svg",
];

const CACHEABLE_API_PATHS = [
  "/api/auth/session",
  "/api/sync",
  "/api/inquiry",
  "/api/admin/branches",
  "/api/admin/users",
];

const OFFLINE_FALLBACK_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Offline Mode · Miss Kuddy Global Resources Enterprises Ltd</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 24px;
      background: #f8f5f0;
      color: #232b18;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .sheet {
      max-width: 460px;
      width: 100%;
      background: #fdfcf9;
      border: 1px solid #dcd6cc;
      border-radius: 6px;
      padding: 28px;
    }
    .tag {
      display: inline-block;
      font-size: 12px;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 999px;
      background: #eff3e9;
      color: #263815;
      margin-bottom: 12px;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 22px;
      line-height: 1.25;
    }
    p {
      margin: 0 0 18px;
      font-size: 14px;
      line-height: 1.6;
      color: #57534d;
    }
    .actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
    a, button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 42px;
      padding: 0 16px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
    }
    .primary {
      background: #3d4f22;
      color: #fcfaf5;
      border: 1px solid #3d4f22;
    }
    .secondary {
      background: #fdfcf9;
      color: #232b18;
      border: 1px solid #c8c0b4;
    }
  </style>
</head>
<body>
  <main class="sheet">
    <span class="tag">Offline Station Mode</span>
    <h1>Network connection unavailable</h1>
    <p>
      Your station is currently offline. Cached Staff and Admin consoles remain available,
      and any floor updates saved in IndexedDB will sync automatically once connectivity returns.
    </p>
    <div class="actions">
      <a class="primary" href="/dashboard">Open Station Console</a>
      <button class="secondary" onclick="location.reload()">Retry Connection</button>
    </div>
  </main>
</body>
</html>`;

function broadcastToClients(message) {
  try {
    if ("BroadcastChannel" in self) {
      const ch = new BroadcastChannel(REALTIME_CHANNEL);
      ch.postMessage(message);
      ch.close();
    }
  } catch {
    // Ignore if unsupported
  }
}

function openSwIndexedDb() {
  return new Promise((resolve) => {
    try {
      const req = self.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("collections")) {
          db.createObjectStore("collections", { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains("sync_outbox")) {
          const outbox = db.createObjectStore("sync_outbox", { keyPath: "id" });
          outbox.createIndex("status", "status", { unique: false });
          outbox.createIndex("createdAt", "createdAt", { unique: false });
        }
        if (!db.objectStoreNames.contains("notifications")) {
          const notif = db.createObjectStore("notifications", { keyPath: "id" });
          notif.createIndex("createdAt", "createdAt", { unique: false });
          notif.createIndex("read", "read", { unique: false });
        }
        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta", { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveNotificationToSwIdb(notification) {
  const db = await openSwIndexedDb();
  if (!db) return;
  await new Promise((resolve) => {
    try {
      const tx = db.transaction("notifications", "readwrite");
      const store = tx.objectStore("notifications");
      store.put({
        id: notification.id || `ntf-${Date.now()}`,
        title: notification.title || "Surulere Production Alert",
        body: notification.body || "",
        category: notification.category || "stage_handoff",
        priority: notification.priority || "normal",
        url: notification.url || "/dashboard",
        jobCode: notification.jobCode,
        actorName: notification.actorName,
        read: false,
        createdAt: notification.createdAt || new Date().toISOString(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  db.close();
}

async function flushOutboxFromSw() {
  const db = await openSwIndexedDb();
  if (!db) return;

  const pending = await new Promise((resolve) => {
    try {
      const tx = db.transaction("sync_outbox", "readonly");
      const req = tx.objectStore("sync_outbox").getAll();
      req.onsuccess = () => {
        const list = (req.result || [])
          .filter((item) => item && item.status === "pending")
          .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
        resolve(list.slice(0, 40));
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });

  if (!pending.length) {
    db.close();
    return;
  }

  try {
    const res = await fetch("/api/sync", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId: "sw-background-sync",
        mutations: pending,
      }),
    });

    if (!res.ok) {
      db.close();
      return;
    }

    const data = await res.json();
    const accepted = Array.isArray(data?.acceptedIds)
      ? data.acceptedIds
      : pending.map((p) => p.id);

    await new Promise((resolve) => {
      const tx = db.transaction(["sync_outbox", "meta"], "readwrite");
      const outbox = tx.objectStore("sync_outbox");
      for (const id of accepted) {
        outbox.delete(id);
      }
      tx.objectStore("meta").put({
        key: "lastSyncedAt",
        value: data?.serverTimestamp || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });

    broadcastToClients({
      type: "SW_OUTBOX_SYNCED",
      syncedCount: accepted.length,
      syncedAt: data?.serverTimestamp || new Date().toISOString(),
    });
  } catch {
    // Will retry on next online / sync event
  } finally {
    db.close();
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                k.startsWith("mkp-console-") &&
                k !== STATIC_CACHE &&
                k !== PAGES_CACHE &&
                k !== API_CACHE
            )
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    // Purge cached auth/console shells immediately when signing out
    if (request.url.includes("/api/auth/logout")) {
      event.waitUntil(
        Promise.all([caches.delete(PAGES_CACHE), caches.delete(API_CACHE)])
      );
    }
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // 1. Static Next.js chunks & brand images: Stale-While-Revalidate
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/images/") ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((res) => {
            if (res && res.ok) {
              cache.put(request, res.clone());
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          return cached;
        }
        const net = await networkPromise;
        return net || new Response("", { status: 504 });
      })
    );
    return;
  }

  // 2. Selected API GETs: Network-First with cached 200 JSON fallback offline
  if (CACHEABLE_API_PATHS.some((p) => url.pathname.startsWith(p))) {
    event.respondWith(
      caches.open(API_CACHE).then(async (cache) => {
        try {
          const res = await fetch(request);
          if (res && res.status === 200) {
            cache.put(request, res.clone());
          }
          return res;
        } catch {
          const cached = await cache.match(request);
          if (cached) {
            return cached;
          }
          return new Response(
            JSON.stringify({ ok: false, offline: true }),
            {
              status: 503,
              headers: { "Content-Type": "application/json" },
            }
          );
        }
      })
    );
    return;
  }

  // 3. Document navigations & Next.js RSC payloads: Network-First with offline cache fallback
  const isNavigation = request.mode === "navigate";
  const isRscPayload = request.headers.get("RSC") === "1";

  if (isNavigation || isRscPayload) {
    event.respondWith(
      caches.open(PAGES_CACHE).then(async (cache) => {
        try {
          const res = await fetch(request);
          if (res && res.status === 200) {
            cache.put(request, res.clone());
          }
          return res;
        } catch {
          const exact = await cache.match(request);
          if (exact) return exact;

          if (isNavigation) {
            const pathOnly = await cache.match(url.pathname);
            if (pathOnly) return pathOnly;

            return new Response(OFFLINE_FALLBACK_HTML, {
              status: 200,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            });
          }

          return new Response("", { status: 504 });
        }
      })
    );
  }
});

self.addEventListener("sync", (event) => {
  if (event.tag === "mkp-outbox-sync") {
    event.waitUntil(flushOutboxFromSw());
  }
});

self.addEventListener("push", (event) => {
  let payload = {
    id: `ntf-${Date.now()}`,
    title: "Miss Kuddy Operations",
    body: "New production update on the Surulere floor.",
    category: "stage_handoff",
    priority: "normal",
    url: "/dashboard",
    createdAt: new Date().toISOString(),
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    (async () => {
      await saveNotificationToSwIdb(payload);
      broadcastToClients({ type: "PUSH_RECEIVED", notification: payload });

      await self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: "/images/mk-apple-icon.png",
        badge: "/images/mk-logo.svg",
        tag: payload.jobCode || payload.id,
        renotify: payload.priority === "high",
        data: {
          url: payload.url || "/dashboard",
          jobCode: payload.jobCode,
          id: payload.id,
        },
        actions: [
          { action: "open", title: "Open Station" },
          { action: "dismiss", title: "Dismiss" },
        ],
      });
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "dismiss") {
    return;
  }

  const targetPath = event.notification.data?.url || "/dashboard";
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin) && "focus" in client) {
            await client.focus();
            if ("navigate" in client) {
              await client.navigate(targetUrl).catch(() => {});
            }
            return;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};

  if (data.type === "SIGNED_OUT") {
    event.waitUntil(
      Promise.all([caches.delete(PAGES_CACHE), caches.delete(API_CACHE)])
    );
    return;
  }

  if (data.type === "FLUSH_OUTBOX") {
    event.waitUntil(flushOutboxFromSw());
    return;
  }

  if (data.type === "PRIME_CONSOLE_CACHE" && Array.isArray(data.routes)) {
    event.waitUntil(
      caches.open(PAGES_CACHE).then(async (cache) => {
        await Promise.all(
          data.routes.map(async (route) => {
            try {
              const res = await fetch(route, { credentials: "same-origin" });
              if (res && res.status === 200) {
                await cache.put(route, res.clone());
              }
            } catch {
              // Skip if offline
            }
          })
        );
        broadcastToClients({ type: "CACHE_PRIMED", routes: data.routes });
      })
    );
  }
});
