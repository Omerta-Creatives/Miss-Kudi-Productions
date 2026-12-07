/**
 * Offline-First IndexedDB Vault, Sync Outbox & Notification Store
 * Powers Staff (/dashboard, /tracker) and Admin/Superadmin (/dashboard, /workspace, /superadmin)
 * during network drops and power switchovers on the Surulere production floor.
 */

export const IDB_NAME = "mkp_offline_db";
export const IDB_VERSION = 1;
export const REALTIME_CHANNEL = "mkp-realtime";

export type OfflineCollectionKey =
  | "orders"
  | "artisans"
  | "branches"
  | "inventory"
  | "purchase_orders"
  | "clients"
  | "expenses"
  | "invoices"
  | "receipts"
  | "audit_logs"
  | "draft_size_matrix";

export type SyncEntityType =
  | "order"
  | "artisan"
  | "branch"
  | "inventory"
  | "purchase_order"
  | "client"
  | "expense"
  | "invoice"
  | "receipt"
  | "audit_log";

export interface SyncOutboxRecord {
  id: string;
  entityType: SyncEntityType;
  action: string;
  entityId: string;
  payload: unknown;
  actorEmail: string;
  actorName: string;
  actorRole: string;
  createdAt: string;
  retryCount: number;
  status: "pending" | "syncing" | "failed";
  lastError?: string;
}

export type NotificationCategory =
  | "order_intake"
  | "stage_handoff"
  | "qc_audit"
  | "inventory_alert"
  | "billing_settlement"
  | "floor_broadcast"
  | "sync_status";

export interface FloorNotificationItem {
  id: string;
  title: string;
  body: string;
  category: NotificationCategory;
  priority: "normal" | "high";
  url: string;
  jobCode?: string;
  actorName?: string;
  targetTiers?: Array<"superadmin" | "admin" | "staff">;
  targetRoles?: string[];
  read: boolean;
  createdAt: string;
}

export interface NotificationPreferences {
  stageHandoffs: boolean;
  newInquiries: boolean;
  lowStockAlerts: boolean;
  billingEvents: boolean;
  floorBroadcasts: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  stageHandoffs: true,
  newInquiries: true,
  lowStockAlerts: true,
  billingEvents: true,
  floorBroadcasts: true,
};

export interface OfflineVaultStats {
  idbAvailable: boolean;
  swActive: boolean;
  online: boolean;
  syncing: boolean;
  pendingOutboxCount: number;
  failedOutboxCount: number;
  unreadNotificationCount: number;
  lastSyncedAt: string | null;
  counts: {
    orders: number;
    artisans: number;
    inventory: number;
    invoices: number;
    receipts: number;
    auditLogs: number;
  };
}

interface CollectionRow {
  key: OfflineCollectionKey;
  items: unknown;
  updatedAt: string;
}

interface MetaRow {
  key: string;
  value: unknown;
  updatedAt: string;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let isFlushing = false;

function isBrowserWithIdb(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

export function openOfflineDb(): Promise<IDBDatabase | null> {
  if (!isBrowserWithIdb()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);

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

      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function emitSyncStateEvent(detail?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("mkp:sync-state", { detail }));
}

function postRealtimeBroadcast(message: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  try {
    if ("BroadcastChannel" in window) {
      const ch = new BroadcastChannel(REALTIME_CHANNEL);
      ch.postMessage(message);
      ch.close();
    }
  } catch {
    // BroadcastChannel optional
  }
}

export async function getIdbMeta<T = unknown>(key: string): Promise<T | null> {
  const db = await openOfflineDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction("meta", "readonly");
      const req = tx.objectStore("meta").get(key);
      req.onsuccess = () => {
        const row = req.result as MetaRow | undefined;
        resolve(row ? (row.value as T) : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function setIdbMeta(key: string, value: unknown): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction("meta", "readwrite");
      tx.objectStore("meta").put({
        key,
        value,
        updatedAt: new Date().toISOString(),
      } satisfies MetaRow);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getDeviceId(): Promise<string> {
  const existing = await getIdbMeta<string>("deviceId");
  if (existing) return existing;
  const created = `dev-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  await setIdbMeta("deviceId", created);
  return created;
}

export async function putCollectionInIdb(
  key: OfflineCollectionKey,
  items: unknown
): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction("collections", "readwrite");
      tx.objectStore("collections").put({
        key,
        items,
        updatedAt: new Date().toISOString(),
      } satisfies CollectionRow);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getCollectionFromIdb<T = unknown>(
  key: OfflineCollectionKey
): Promise<T | null> {
  const db = await openOfflineDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction("collections", "readonly");
      const req = tx.objectStore("collections").get(key);
      req.onsuccess = () => {
        const row = req.result as CollectionRow | undefined;
        resolve(row ? (row.items as T) : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listOutboxMutations(): Promise<SyncOutboxRecord[]> {
  const db = await openOfflineDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction("sync_outbox", "readonly");
      const req = tx.objectStore("sync_outbox").getAll();
      req.onsuccess = () => {
        const list = ((req.result as SyncOutboxRecord[]) || []).sort((a, b) =>
          a.createdAt.localeCompare(b.createdAt)
        );
        resolve(list);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function enqueueOutboxMutation(params: {
  entityType: SyncEntityType;
  action: string;
  entityId: string;
  payload: unknown;
  actorEmail?: string;
  actorName?: string;
  actorRole?: string;
}): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;

  const record: SyncOutboxRecord = {
    id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    entityType: params.entityType,
    action: params.action,
    entityId: params.entityId,
    payload: params.payload,
    actorEmail: params.actorEmail || "system@misskuddy.local",
    actorName: params.actorName || "Surulere Station",
    actorRole: params.actorRole || "staff",
    createdAt: new Date().toISOString(),
    retryCount: 0,
    status: "pending",
  };

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction("sync_outbox", "readwrite");
      const store = tx.objectStore("sync_outbox");
      // Coalesce older pending snapshot mutation on the exact same entityType + entityId
      const allReq = store.getAll();
      allReq.onsuccess = () => {
        const existing = (allReq.result as SyncOutboxRecord[]) || [];
        for (const prev of existing) {
          if (
            prev.status === "pending" &&
            prev.entityType === record.entityType &&
            prev.entityId === record.entityId &&
            prev.action === record.action
          ) {
            store.delete(prev.id);
          }
        }
        store.put(record);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });

  emitSyncStateEvent({ queued: true });
  postRealtimeBroadcast({ type: "OUTBOX_UPDATED" });

  // Register Background Sync on Service Worker when offline or backgrounded
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    navigator.serviceWorker.ready
      .then((reg) => {
        const syncReg = reg as ServiceWorkerRegistration & {
          sync?: { register: (tag: string) => Promise<void> };
        };
        if (syncReg.sync) {
          return syncReg.sync.register("mkp-outbox-sync").catch(() => {});
        }
      })
      .catch(() => {});
  }

  // Schedule opportunistic flush if online
  if (typeof navigator !== "undefined" && navigator.onLine) {
    scheduleOutboxFlush(400);
  }
}

export function scheduleOutboxFlush(delayMs = 350) {
  if (typeof window === "undefined") return;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushSyncOutbox();
  }, delayMs);
}

export async function clearOutboxIds(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction("sync_outbox", "readwrite");
      const store = tx.objectStore("sync_outbox");
      for (const id of ids) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function markOutboxFailed(ids: string[], errorMsg: string): Promise<void> {
  if (!ids.length) return;
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction("sync_outbox", "readwrite");
      const store = tx.objectStore("sync_outbox");
      for (const id of ids) {
        const getReq = store.get(id);
        getReq.onsuccess = () => {
          const item = getReq.result as SyncOutboxRecord | undefined;
          if (item) {
            store.put({
              ...item,
              retryCount: item.retryCount + 1,
              status: item.retryCount + 1 >= 5 ? "failed" : "pending",
              lastError: errorMsg,
            } satisfies SyncOutboxRecord);
          }
        };
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function retryFailedOutboxMutations(): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction("sync_outbox", "readwrite");
      const store = tx.objectStore("sync_outbox");
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as SyncOutboxRecord[]) || [];
        for (const item of list) {
          if (item.status === "failed") {
            store.put({ ...item, status: "pending", retryCount: 0, lastError: undefined });
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  await flushSyncOutbox();
}

export async function flushSyncOutbox(): Promise<{
  flushed: number;
  remaining: number;
  ok: boolean;
}> {
  if (typeof window === "undefined") {
    return { flushed: 0, remaining: 0, ok: false };
  }
  if (!navigator.onLine) {
    const all = await listOutboxMutations();
    return { flushed: 0, remaining: all.length, ok: false };
  }
  if (isFlushing) {
    const all = await listOutboxMutations();
    return { flushed: 0, remaining: all.length, ok: true };
  }

  const all = await listOutboxMutations();
  const pending = all.filter((m) => m.status === "pending");
  if (pending.length === 0) {
    return { flushed: 0, remaining: all.length, ok: true };
  }

  isFlushing = true;
  emitSyncStateEvent({ syncing: true });

  try {
    const batch = pending.slice(0, 40);
    const deviceId = await getDeviceId();
    const res = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId,
        mutations: batch,
      }),
    });

    if (res.status === 401) {
      // Not signed in as staff/admin right now; keep mutations safely queued in IndexedDB
      isFlushing = false;
      emitSyncStateEvent({ syncing: false });
      return { flushed: 0, remaining: all.length, ok: false };
    }

    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      await markOutboxFailed(
        batch.map((b) => b.id),
        `HTTP ${res.status}: ${text.slice(0, 120)}`
      );
      isFlushing = false;
      emitSyncStateEvent({ syncing: false });
      const left = await listOutboxMutations();
      return { flushed: 0, remaining: left.length, ok: false };
    }

    const data = await res.json();
    const ackIds: string[] = Array.isArray(data?.acceptedIds)
      ? data.acceptedIds
      : batch.map((b) => b.id);

    await clearOutboxIds(ackIds);
    const syncedAt = data?.serverTimestamp || new Date().toISOString();
    await setIdbMeta("lastSyncedAt", syncedAt);

    if (Array.isArray(data?.notifications) && data.notifications.length > 0) {
      for (const n of data.notifications as FloorNotificationItem[]) {
        await upsertNotificationInIdb(n);
      }
    }

    isFlushing = false;
    const left = await listOutboxMutations();
    emitSyncStateEvent({ syncing: false, lastSyncedAt: syncedAt });
    postRealtimeBroadcast({ type: "SYNC_COMPLETED", syncedAt });

    // Continue draining if more than 40 items were queued
    if (left.some((m) => m.status === "pending")) {
      scheduleOutboxFlush(200);
    }

    return { flushed: ackIds.length, remaining: left.length, ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network unreachable";
    await markOutboxFailed(
      pending.slice(0, 40).map((b) => b.id),
      msg
    );
    isFlushing = false;
    emitSyncStateEvent({ syncing: false });
    const left = await listOutboxMutations();
    return { flushed: 0, remaining: left.length, ok: false };
  }
}

// --- Notifications Inbox in IndexedDB ---

export async function upsertNotificationInIdb(
  item: FloorNotificationItem
): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction("notifications", "readwrite");
      const store = tx.objectStore("notifications");
      const existingReq = store.get(item.id);
      existingReq.onsuccess = () => {
        const existing = existingReq.result as FloorNotificationItem | undefined;
        store.put({
          ...item,
          read: existing ? existing.read || item.read : Boolean(item.read),
        });
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  emitSyncStateEvent({ notificationsUpdated: true });
}

export async function addLocalNotification(
  input: Omit<FloorNotificationItem, "id" | "read" | "createdAt"> & {
    id?: string;
    createdAt?: string;
  }
): Promise<FloorNotificationItem> {
  const created: FloorNotificationItem = {
    id:
      input.id ||
      `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: input.title,
    body: input.body,
    category: input.category,
    priority: input.priority || "normal",
    url: input.url || "/dashboard",
    jobCode: input.jobCode,
    actorName: input.actorName,
    targetTiers: input.targetTiers,
    targetRoles: input.targetRoles,
    read: false,
    createdAt: input.createdAt || new Date().toISOString(),
  };
  await upsertNotificationInIdb(created);
  postRealtimeBroadcast({ type: "NOTIFICATION_ADDED", notification: created });
  return created;
}

export async function listLocalNotifications(
  limit = 50
): Promise<FloorNotificationItem[]> {
  const db = await openOfflineDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction("notifications", "readonly");
      const req = tx.objectStore("notifications").getAll();
      req.onsuccess = () => {
        const all = ((req.result as FloorNotificationItem[]) || []).sort(
          (a, b) => b.createdAt.localeCompare(a.createdAt)
        );
        resolve(all.slice(0, limit));
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function markNotificationRead(id: string): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction("notifications", "readwrite");
      const store = tx.objectStore("notifications");
      const req = store.get(id);
      req.onsuccess = () => {
        const item = req.result as FloorNotificationItem | undefined;
        if (item && !item.read) {
          store.put({ ...item, read: true });
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  emitSyncStateEvent({ notificationsUpdated: true });
}

export async function markAllNotificationsRead(): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction("notifications", "readwrite");
      const store = tx.objectStore("notifications");
      const req = store.getAll();
      req.onsuccess = () => {
        const all = (req.result as FloorNotificationItem[]) || [];
        for (const item of all) {
          if (!item.read) {
            store.put({ ...item, read: true });
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  emitSyncStateEvent({ notificationsUpdated: true });
}

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const saved = await getIdbMeta<Partial<NotificationPreferences>>(
    "notificationPrefs"
  );
  return {
    ...DEFAULT_NOTIFICATION_PREFS,
    ...(saved || {}),
  };
}

export async function saveNotificationPreferences(
  prefs: NotificationPreferences
): Promise<void> {
  await setIdbMeta("notificationPrefs", prefs);
  emitSyncStateEvent({ prefsUpdated: true });
}

export async function getOfflineVaultStats(): Promise<OfflineVaultStats> {
  const idbAvailable = Boolean(await openOfflineDb());
  const online = typeof navigator !== "undefined" ? navigator.onLine : true;
  let swActive = false;
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      swActive = Boolean(reg?.active);
    } catch {
      swActive = false;
    }
  }

  const [
    outbox,
    notifications,
    lastSyncedAt,
    orders,
    artisans,
    inventory,
    invoices,
    receipts,
    auditLogs,
  ] = await Promise.all([
    listOutboxMutations(),
    listLocalNotifications(100),
    getIdbMeta<string>("lastSyncedAt"),
    getCollectionFromIdb<unknown[]>("orders"),
    getCollectionFromIdb<unknown[]>("artisans"),
    getCollectionFromIdb<unknown[]>("inventory"),
    getCollectionFromIdb<unknown[]>("invoices"),
    getCollectionFromIdb<unknown[]>("receipts"),
    getCollectionFromIdb<unknown[]>("audit_logs"),
  ]);

  return {
    idbAvailable,
    swActive,
    online,
    syncing: isFlushing,
    pendingOutboxCount: outbox.filter((m) => m.status !== "failed").length,
    failedOutboxCount: outbox.filter((m) => m.status === "failed").length,
    unreadNotificationCount: notifications.filter((n) => !n.read).length,
    lastSyncedAt: lastSyncedAt || null,
    counts: {
      orders: Array.isArray(orders) ? orders.length : 0,
      artisans: Array.isArray(artisans) ? artisans.length : 0,
      inventory: Array.isArray(inventory) ? inventory.length : 0,
      invoices: Array.isArray(invoices) ? invoices.length : 0,
      receipts: Array.isArray(receipts) ? receipts.length : 0,
      auditLogs: Array.isArray(auditLogs) ? auditLogs.length : 0,
    },
  };
}

export async function clearOfflineVaultOnSignOut(): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(
        ["collections", "notifications", "meta"],
        "readwrite"
      );
      tx.objectStore("collections").clear();
      tx.objectStore("notifications").clear();
      tx.objectStore("meta").delete("lastSyncedAt");
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function notifyServiceWorkerSignedOut() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.ready
    .then((reg) => {
      reg.active?.postMessage({ type: "SIGNED_OUT" });
    })
    .catch(() => {});
}

export async function primeConsoleRoutesCache(routes: string[]): Promise<boolean> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return false;
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!reg.active) return false;
    reg.active.postMessage({
      type: "PRIME_CONSOLE_CACHE",
      routes,
    });
    return true;
  } catch {
    return false;
  }
}
