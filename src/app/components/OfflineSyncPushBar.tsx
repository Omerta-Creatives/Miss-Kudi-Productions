"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addLocalNotification,
  DEFAULT_NOTIFICATION_PREFS,
  FloorNotificationItem,
  getNotificationPreferences,
  getOfflineVaultStats,
  listLocalNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  NotificationPreferences,
  OfflineVaultStats,
  primeConsoleRoutesCache,
  REALTIME_CHANNEL,
  retryFailedOutboxMutations,
  saveNotificationPreferences,
} from "../lib/offline-db";
import {
  ArtisanStaff,
  canManageFactory,
  hydrateAndSyncOfflineStore,
  isSuperAdminUser,
} from "../lib/production-os";
import { ModalDialog } from "./ProductionJobTicketModal";
import { UiIcon } from "./UiIcon";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

interface OfflineSyncPushBarProps {
  user: ArtisanStaff;
  authenticated: boolean;
  variant?: "header" | "drawer";
}

export function OfflineSyncPushBar({
  user,
  authenticated,
  variant = "header",
}: OfflineSyncPushBarProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"alerts" | "offline">("alerts");
  const [stats, setStats] = useState<OfflineVaultStats>({
    idbAvailable: true,
    swActive: false,
    online: true,
    syncing: false,
    pendingOutboxCount: 0,
    failedOutboxCount: 0,
    unreadNotificationCount: 0,
    lastSyncedAt: null,
    counts: {
      orders: 0,
      artisans: 0,
      inventory: 0,
      invoices: 0,
      receipts: 0,
      auditLogs: 0,
    },
  });
  const [notifications, setNotifications] = useState<FloorNotificationItem[]>([]);
  const [prefs, setPrefs] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFS
  );
  const [pushSupported, setPushSupported] = useState(false);
  const [pushPermission, setPushPermission] =
    useState<NotificationPermission>("default");
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [broadcastTitle, setBroadcastTitle] = useState("Floor Update");
  const [broadcastBody, setBroadcastBody] = useState("");
  const [broadcastAudience, setBroadcastAudience] = useState<
    "all" | "staff" | "admin"
  >("all");
  const [broadcastPriority, setBroadcastPriority] = useState<"normal" | "high">(
    "normal"
  );

  const isManager = canManageFactory(user);
  const isSuper = isSuperAdminUser(user);

  const refreshState = useCallback(async () => {
    const [nextStats, nextList, nextPrefs] = await Promise.all([
      getOfflineVaultStats(),
      listLocalNotifications(40),
      getNotificationPreferences(),
    ]);
    setStats(nextStats);
    setNotifications(nextList);
    setPrefs(nextPrefs);

    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window
    ) {
      setPushSupported(true);
      setPushPermission(Notification.permission);
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        setPushSubscribed(Boolean(sub));
      } catch {
        setPushSubscribed(false);
      }
    } else {
      setPushSupported(false);
    }
  }, []);

  // Register Service Worker, hydrate IndexedDB, and listen for live updates
  useEffect(() => {
    if (typeof window === "undefined") return;

    let mounted = true;

    const bootOfflineAndSw = async () => {
      if ("serviceWorker" in navigator) {
        try {
          await navigator.serviceWorker.register("/sw.js", { scope: "/" });
          if (authenticated) {
            const routes = [
              "/dashboard",
              "/tracker",
              ...(isManager ? ["/workspace"] : []),
              ...(isSuper ? ["/superadmin"] : []),
            ];
            void primeConsoleRoutesCache(routes);
          }
        } catch {
          // SW optional in restricted contexts
        }
      }

      await hydrateAndSyncOfflineStore();
      if (mounted) {
        await refreshState();
      }
    };

    if (variant === "header") {
      void bootOfflineAndSw();
    } else {
      void refreshState();
    }

    const onOnline = () => {
      void hydrateAndSyncOfflineStore().then(() => {
        if (mounted) void refreshState();
      });
    };
    const onOffline = () => {
      if (mounted) void refreshState();
    };
    const onSyncChange = () => {
      if (mounted) void refreshState();
    };
    const onOpenModal = (e: Event) => {
      if (variant !== "header") return;
      const custom = e as CustomEvent<{ tab?: "alerts" | "offline" }>;
      if (custom.detail?.tab) {
        setActiveTab(custom.detail.tab);
      }
      setOpen(true);
      void refreshState();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("mkp:sync-state", onSyncChange);
    window.addEventListener("mkp:idb-hydrated", onSyncChange);
    window.addEventListener("mkp:open-sync-center", onOpenModal);

    let channel: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      try {
        channel = new BroadcastChannel(REALTIME_CHANNEL);
        channel.onmessage = (ev) => {
          if (!mounted) return;
          if (ev.data?.type === "SW_OUTBOX_SYNCED") {
            void hydrateAndSyncOfflineStore({ pullRemote: true });
          }
          void refreshState();
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      mounted = false;
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("mkp:sync-state", onSyncChange);
      window.removeEventListener("mkp:idb-hydrated", onSyncChange);
      window.removeEventListener("mkp:open-sync-center", onOpenModal);
      channel?.close();
    };
  }, [authenticated, isManager, isSuper, refreshState, variant]);

  if (!authenticated) return null;

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 5000);
  };

  const handleEnablePush = async () => {
    if (!pushSupported || busyAction) return;
    setBusyAction("subscribe");
    try {
      const perm = await Notification.requestPermission();
      setPushPermission(perm);
      if (perm !== "granted") {
        showFeedback(
          "Notification permission was not granted in browser settings."
        );
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const keyRes = await fetch("/api/push/subscribe", { cache: "no-store" });
      const keyData = await keyRes.json();
      if (!keyRes.ok || !keyData?.publicKey) {
        showFeedback(keyData?.error || "Unable to fetch push server key.");
        return;
      }

      const existing = await reg.pushManager.getSubscription();
      const subscription =
        existing ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
        }));

      const saveRes = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      });

      if (!saveRes.ok) {
        const err = await saveRes.json().catch(() => ({}));
        showFeedback(err?.error || "Could not save push subscription.");
        return;
      }

      setPushSubscribed(true);
      await addLocalNotification({
        title: "Push Alerts Enabled",
        body: `This device is subscribed for ${user.name} (${user.station}).`,
        category: "sync_status",
        priority: "normal",
        url: "/dashboard",
        actorName: user.name,
      });
      await refreshState();
      showFeedback("Push notifications enabled on this device.");
    } catch (err) {
      showFeedback(
        err instanceof Error ? err.message : "Could not enable push alerts."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisablePush = async () => {
    if (busyAction) return;
    setBusyAction("unsubscribe");
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint }),
        }).catch(() => {});
      }
      setPushSubscribed(false);
      await refreshState();
      showFeedback("Push notifications disabled on this device.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleTestPush = async () => {
    if (busyAction) return;
    setBusyAction("test");
    try {
      const res = await fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "test" }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.notification) {
        await addLocalNotification(data.notification);
      }
      if (
        !pushSubscribed &&
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.showNotification("Surulere Station Alert", {
          body: `Local notification verified for ${user.name}.`,
          icon: "/images/mk-apple-icon.png",
        });
      }
      await refreshState();
      showFeedback(
        data?.delivered > 0
          ? "Test push delivered to your device."
          : "Test alert recorded in your station inbox."
      );
    } catch {
      await addLocalNotification({
        title: "Offline Station Test Alert",
        body: "Saved locally in IndexedDB while offline.",
        category: "sync_status",
        priority: "normal",
        url: "/dashboard",
      });
      await refreshState();
      showFeedback("Offline test alert saved to IndexedDB.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastBody.trim() || busyAction) return;
    setBusyAction("broadcast");
    try {
      const res = await fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "broadcast",
          title: broadcastTitle.trim() || "Floor Dispatch",
          body: broadcastBody.trim(),
          audience: broadcastAudience,
          priority: broadcastPriority,
          url: "/dashboard",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showFeedback(data?.error || "Could not send broadcast.");
        return;
      }
      if (data?.notification) {
        await addLocalNotification(data.notification);
      }
      setBroadcastBody("");
      await refreshState();
      showFeedback(
        `Broadcast sent (${data?.delivered || 0} push device${
          data?.delivered === 1 ? "" : "s"
        } reached, saved to station feed).`
      );
    } catch {
      showFeedback("Connect to network to dispatch plant-wide push broadcasts.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleManualSync = async () => {
    if (busyAction) return;
    setBusyAction("sync");
    try {
      const res = await hydrateAndSyncOfflineStore({ pullRemote: true });
      await refreshState();
      showFeedback(
        res.synced
          ? "IndexedDB synced with server."
          : stats.online
          ? "Local IndexedDB verified."
          : "Station is offline. Changes remain safely queued in IndexedDB."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handlePrimeOffline = async () => {
    if (busyAction) return;
    setBusyAction("prime");
    try {
      const routes = [
        "/dashboard",
        "/tracker",
        ...(isManager ? ["/workspace"] : []),
        ...(isSuper ? ["/superadmin"] : []),
      ];
      const ok = await primeConsoleRoutesCache(routes);
      await hydrateAndSyncOfflineStore({ pullRemote: true });
      await refreshState();
      showFeedback(
        ok
          ? "Console pages & IndexedDB cached for offline use."
          : "IndexedDB data saved locally."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleTogglePref = async (key: keyof NotificationPreferences) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    await saveNotificationPreferences(next);
  };

  const statusLabel = !stats.online
    ? stats.pendingOutboxCount > 0
      ? `Offline · ${stats.pendingOutboxCount} queued`
      : "Offline mode"
    : stats.syncing
    ? "Syncing..."
    : stats.pendingOutboxCount > 0
    ? `${stats.pendingOutboxCount} pending`
    : "Offline ready";

  if (variant === "drawer") {
    return (
      <div className="offline-drawer-triggers">
        <button
          type="button"
          className="button button-light"
          style={{
            width: "100%",
            border: "1px solid var(--line)",
            justifyContent: "space-between",
            minHeight: 40,
            fontSize: 12,
          }}
          onClick={() => {
            window.dispatchEvent(
              new CustomEvent("mkp:open-sync-center", {
                detail: { tab: "alerts" },
              })
            );
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <UiIcon name="bell" size={14} />
            <span>Notifications &amp; Offline Sync</span>
          </span>
          <span className="mono" style={{ fontSize: 11 }}>
            {stats.unreadNotificationCount > 0
              ? `${stats.unreadNotificationCount} unread`
              : statusLabel}
          </span>
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="sync-push-cluster">
        <button
          type="button"
          className={`sync-status-pill ${
            !stats.online
              ? "is-offline"
              : stats.pendingOutboxCount > 0
              ? "is-pending"
              : "is-synced"
          }`}
          onClick={() => {
            setActiveTab("offline");
            setOpen(true);
            void refreshState();
          }}
          title="IndexedDB & Service Worker Offline Sync Status"
        >
          <span className="sync-status-dot" aria-hidden="true" />
          <span className="mono">{statusLabel}</span>
        </button>

        <button
          type="button"
          className="push-bell-btn"
          aria-label={
            stats.unreadNotificationCount > 0
              ? `Notifications (${stats.unreadNotificationCount} unread)`
              : "Notifications and Push Settings"
          }
          onClick={() => {
            setActiveTab("alerts");
            setOpen(true);
            void refreshState();
          }}
        >
          <UiIcon name="bell" size={15} />
          {stats.unreadNotificationCount > 0 && (
            <span className="push-unread-badge mono">
              {stats.unreadNotificationCount > 9
                ? "9+"
                : stats.unreadNotificationCount}
            </span>
          )}
        </button>
      </div>

      <ModalDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Notifications & Offline Sync"
        maxWidth={620}
      >
        <div className="sync-center-shell">
          <div className="sync-center-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "alerts"}
              className={`sync-center-tab ${
                activeTab === "alerts" ? "active" : ""
              }`}
              onClick={() => setActiveTab("alerts")}
            >
              <UiIcon name="bell" size={14} />
              <span>Push &amp; Inbox</span>
              {stats.unreadNotificationCount > 0 && (
                <span className="sidebar-nav-badge">
                  {stats.unreadNotificationCount}
                </span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "offline"}
              className={`sync-center-tab ${
                activeTab === "offline" ? "active" : ""
              }`}
              onClick={() => setActiveTab("offline")}
            >
              <UiIcon name={stats.online ? "wifi" : "offline"} size={14} />
              <span>Offline &amp; IndexedDB</span>
              {stats.pendingOutboxCount > 0 && (
                <span className="sidebar-nav-badge">
                  {stats.pendingOutboxCount}
                </span>
              )}
            </button>
          </div>

          {feedback && (
            <div
              role="status"
              aria-live="polite"
              className="mkp-banner mkp-banner-olive"
              style={{ marginBottom: 14, fontSize: 12.5 }}
            >
              {feedback}
            </div>
          )}

          {activeTab === "alerts" ? (
            <div className="sync-center-section">
              <div className="ticket-box">
                <div className="sync-card-head">
                  <div>
                    <div className="ticket-label">Web Push notifications</div>
                    <div style={{ fontWeight: 600, fontSize: 14, marginTop: 2 }}>
                      {!pushSupported
                        ? "Browser push unavailable (local inbox active)"
                        : pushSubscribed
                        ? "Active on this workstation"
                        : pushPermission === "denied"
                        ? "Blocked in browser site settings"
                        : "Enable real-time station push alerts"}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {pushSupported &&
                      (pushSubscribed ? (
                        <button
                          type="button"
                          className="button button-light"
                          style={{ minHeight: 36, fontSize: 12 }}
                          disabled={Boolean(busyAction)}
                          onClick={handleDisablePush}
                        >
                          {busyAction === "unsubscribe" ? "Saving..." : "Disable"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="button button-dark"
                          style={{ minHeight: 36, fontSize: 12 }}
                          disabled={
                            Boolean(busyAction) || pushPermission === "denied"
                          }
                          onClick={handleEnablePush}
                        >
                          {busyAction === "subscribe"
                            ? "Enabling..."
                            : "Enable Push"}
                        </button>
                      ))}
                    <button
                      type="button"
                      className="button button-light"
                      style={{ minHeight: 36, fontSize: 12 }}
                      disabled={Boolean(busyAction)}
                      onClick={handleTestPush}
                    >
                      {busyAction === "test" ? "Sending..." : "Test Alert"}
                    </button>
                  </div>
                </div>

                <div className="sync-pref-grid">
                  <label className="sync-pref-item">
                    <input
                      type="checkbox"
                      checked={prefs.stageHandoffs}
                      onChange={() => handleTogglePref("stageHandoffs")}
                    />
                    <span>Stage handoffs &amp; QC</span>
                  </label>
                  <label className="sync-pref-item">
                    <input
                      type="checkbox"
                      checked={prefs.newInquiries}
                      onChange={() => handleTogglePref("newInquiries")}
                    />
                    <span>New quote briefs</span>
                  </label>
                  {isManager && (
                    <>
                      <label className="sync-pref-item">
                        <input
                          type="checkbox"
                          checked={prefs.lowStockAlerts}
                          onChange={() => handleTogglePref("lowStockAlerts")}
                        />
                        <span>Low fabric stock</span>
                      </label>
                      <label className="sync-pref-item">
                        <input
                          type="checkbox"
                          checked={prefs.billingEvents}
                          onChange={() => handleTogglePref("billingEvents")}
                        />
                        <span>Invoices &amp; receipts</span>
                      </label>
                    </>
                  )}
                </div>
              </div>

              {isManager && (
                <form
                  onSubmit={handleBroadcast}
                  className="ticket-box"
                  style={{ marginTop: 12 }}
                >
                  <div className="ticket-label" style={{ marginBottom: 8 }}>
                    Send floor broadcast
                  </div>
                  <div className="sync-broadcast-row">
                    <input
                      type="text"
                      className="table-input"
                      placeholder="Alert title"
                      value={broadcastTitle}
                      onChange={(e) => setBroadcastTitle(e.target.value)}
                      maxLength={80}
                    />
                    <select
                      className="table-select"
                      aria-label="Broadcast audience"
                      value={broadcastAudience}
                      onChange={(e) =>
                        setBroadcastAudience(
                          e.target.value as "all" | "staff" | "admin"
                        )
                      }
                    >
                      <option value="all">All Staff &amp; Admins</option>
                      <option value="staff">Floor Staff Only</option>
                      <option value="admin">Admins Only</option>
                    </select>
                    <select
                      className="table-select"
                      aria-label="Broadcast priority"
                      value={broadcastPriority}
                      onChange={(e) =>
                        setBroadcastPriority(
                          e.target.value as "normal" | "high"
                        )
                      }
                    >
                      <option value="normal">Standard</option>
                      <option value="high">Urgent</option>
                    </select>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      marginTop: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <input
                      type="text"
                      className="table-input"
                      style={{ flex: 1, minWidth: 200 }}
                      placeholder="Message to floor stations (e.g. Line 2 shift briefing at 2:00 PM)..."
                      value={broadcastBody}
                      onChange={(e) => setBroadcastBody(e.target.value)}
                      maxLength={240}
                    />
                    <button
                      type="submit"
                      className="button button-dark"
                      style={{ minHeight: 38, fontSize: 12 }}
                      disabled={!broadcastBody.trim() || Boolean(busyAction)}
                    >
                      {busyAction === "broadcast" ? "Sending..." : "Send Push"}
                    </button>
                  </div>
                </form>
              )}

              <div style={{ marginTop: 16 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 8,
                  }}
                >
                  <span className="ticket-label">
                    Station inbox ({notifications.length})
                  </span>
                  {stats.unreadNotificationCount > 0 && (
                    <button
                      type="button"
                      className="mkp-inline-btn"
                      onClick={() => {
                        void markAllNotificationsRead().then(refreshState);
                      }}
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                {notifications.length === 0 ? (
                  <div className="ticket-box" style={{ color: "var(--muted)", fontSize: 13 }}>
                    No alerts yet. Stage updates, new production briefs, and stock notices appear here and sync offline in IndexedDB.
                  </div>
                ) : (
                  <ul className="sync-notif-list">
                    {notifications.map((item) => (
                      <li
                        key={item.id}
                        className={`sync-notif-item ${
                          item.read ? "is-read" : "is-unread"
                        }`}
                      >
                        <button
                          type="button"
                          className="sync-notif-btn"
                          onClick={() => {
                            void markNotificationRead(item.id).then(refreshState);
                            setOpen(false);
                            if (item.url) {
                              router.push(item.url);
                            }
                          }}
                        >
                          <div className="sync-notif-top">
                            <strong>{item.title}</strong>
                            <span className="mono">
                              {new Date(item.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          <p>{item.body}</p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="sync-center-section">
              <div className="sync-stats-grid">
                <div className="ticket-box">
                  <span className="ticket-label">Connection</span>
                  <div className="ticket-value mono">
                    {stats.online ? "Online" : "Offline"}
                  </div>
                  <div className="ticket-sub">
                    {stats.swActive
                      ? "Service Worker active"
                      : "Service Worker registering"}
                  </div>
                </div>

                <div className="ticket-box">
                  <span className="ticket-label">Sync outbox</span>
                  <div className="ticket-value mono">
                    {stats.pendingOutboxCount} queued
                  </div>
                  <div className="ticket-sub">
                    {stats.failedOutboxCount > 0
                      ? `${stats.failedOutboxCount} awaiting retry`
                      : "Auto-flushes on reconnect"}
                  </div>
                </div>

                <div className="ticket-box">
                  <span className="ticket-label">IndexedDB vault</span>
                  <div className="ticket-value mono">
                    {stats.idbAvailable ? "Active" : "Fallback"}
                  </div>
                  <div className="ticket-sub">
                    {stats.lastSyncedAt
                      ? `Synced ${new Date(
                          stats.lastSyncedAt
                        ).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}`
                      : "Ready for floor writes"}
                  </div>
                </div>
              </div>

              <div className="ticket-box" style={{ marginTop: 12 }}>
                <div className="ticket-label" style={{ marginBottom: 8 }}>
                  Offline records stored on this device
                </div>
                <div className="sync-counts-row mono">
                  <span>Orders: {stats.counts.orders}</span>
                  <span>Team: {stats.counts.artisans}</span>
                  <span>Inventory: {stats.counts.inventory}</span>
                  {isManager && (
                    <span>
                      Billing: {stats.counts.invoices + stats.counts.receipts}
                    </span>
                  )}
                  <span>Logs: {stats.counts.auditLogs}</span>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: 10,
                  marginTop: 14,
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  className="button button-dark"
                  style={{ minHeight: 40, fontSize: 12.5 }}
                  disabled={Boolean(busyAction)}
                  onClick={handleManualSync}
                >
                  <UiIcon name="refresh" size={14} />{" "}
                  {busyAction === "sync" ? "Syncing..." : "Sync Now"}
                </button>
                <button
                  type="button"
                  className="button button-light"
                  style={{ minHeight: 40, fontSize: 12.5 }}
                  disabled={Boolean(busyAction)}
                  onClick={handlePrimeOffline}
                >
                  {busyAction === "prime"
                    ? "Caching..."
                    : "Cache Offline Console"}
                </button>
                {stats.failedOutboxCount > 0 && (
                  <button
                    type="button"
                    className="button button-light"
                    style={{ minHeight: 40, fontSize: 12.5 }}
                    onClick={() => {
                      void retryFailedOutboxMutations().then(refreshState);
                    }}
                  >
                    Retry Failed ({stats.failedOutboxCount})
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </ModalDialog>
    </>
  );
}
