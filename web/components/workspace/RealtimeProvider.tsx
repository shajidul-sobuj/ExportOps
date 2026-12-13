'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { createClient, isSupabaseBrowserConfigured } from '@/lib/supabase/client';
import { useToast } from '@/components/domain/ToastContext';
import { safeEpochMs } from '@/lib/format';

export interface LiveAlertItem {
  id: string;
  kind: string;
  severity: 'error' | 'warning' | 'info';
  shipment_id: string | null;
  document_id?: string | null;
  lc_id: string | null;
  bond_entry_id: string | null;
  due_date: string | null;
  message: string;
  read_at: string | null;
  created_at: string;
  href?: string;
}

export type RealtimeStatus = 'live' | 'connecting' | 'polling' | 'demo';

interface RealtimeContextValue {
  alerts: LiveAlertItem[];
  unreadCount: number;
  status: RealtimeStatus;
  refreshing: boolean;
  hasLoaded: boolean;
  lastSyncedAt: string | null;
  browserAlertsSupported: boolean;
  browserAlertsEnabled: boolean;
  enableBrowserAlerts: () => Promise<boolean>;
  disableBrowserAlerts: () => void;
  refreshNotifications: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markUnread: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const RealtimeContext = createContext<RealtimeContextValue>({
  alerts: [],
  unreadCount: 0,
  status: 'connecting',
  refreshing: false,
  hasLoaded: false,
  lastSyncedAt: null,
  browserAlertsSupported: false,
  browserAlertsEnabled: false,
  enableBrowserAlerts: async () => false,
  disableBrowserAlerts: () => {},
  refreshNotifications: async () => {},
  markRead: async () => {},
  markUnread: async () => {},
  markAllRead: async () => {},
});

const DESKTOP_ALERTS_STORAGE_KEY = 'exportops-desktop-alerts';

export function sortLiveAlertsDesc(items: LiveAlertItem[]): LiveAlertItem[] {
  const byId = new Map<string, LiveAlertItem>();
  for (const item of items) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort((a, b) => {
    const diff = safeEpochMs(b.created_at) - safeEpochMs(a.created_at);
    if (diff !== 0) return diff;
    return b.id.localeCompare(a.id);
  });
}

export function formatRealtimeToast(
  table: string,
  eventType: string,
  record: Record<string, unknown> | null
): { message: string; tone: 'success' | 'error' | 'info' } | null {
  if (!record) return null;

  if (table === 'alerts' && eventType === 'INSERT') {
    const msg = typeof record.message === 'string' ? record.message : 'New compliance alert';
    const sev = record.severity;
    const kind = String(record.kind ?? '');
    if (kind === 'document_ready') {
      return { message: msg, tone: 'success' };
    }
    return {
      message: msg,
      tone: sev === 'error' ? 'error' : 'info',
    };
  }

  if (table === 'documents' && eventType === 'UPDATE') {
    const status = String(record.status ?? '');
    const file = String(record.original_filename ?? 'Document');
    if (status === 'needs_review') {
      return { message: `OCR complete — ${file} is ready for review`, tone: 'success' };
    }
    if (status === 'failed') {
      return { message: `OCR failed for ${file}`, tone: 'error' };
    }
  }

  return null;
}

export function RealtimeProvider({
  activeCompanyId,
  isPlatformAdmin,
  isDemoMode = false,
  children,
}: {
  activeCompanyId?: string;
  isPlatformAdmin: boolean;
  isDemoMode?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? '';
  const { notify } = useToast();

  const [alerts, setAlerts] = useState<LiveAlertItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [status, setStatus] = useState<RealtimeStatus>(isDemoMode ? 'demo' : 'connecting');
  const [refreshing, setRefreshing] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [browserAlertsSupported, setBrowserAlertsSupported] = useState(false);
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState(false);

  const alertsRef = useRef<LiveAlertItem[]>([]);
  const pendingOverridesRef = useRef<
    Map<string, { read_at: string | null; expiresAt: number }>
  >(new Map());
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPulseFingerprintRef = useRef<string | null>(null);
  const lastPulseInvoiceIdRef = useRef<string | null>(null);
  const lastPulseRequestIdRef = useRef<string | null>(null);
  const browserAlertsEnabledRef = useRef(false);

  useEffect(() => {
    alertsRef.current = alerts;
  }, [alerts]);

  useEffect(() => {
    browserAlertsEnabledRef.current = browserAlertsEnabled;
  }, [browserAlertsEnabled]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    setBrowserAlertsSupported(true);
    const saved = window.localStorage.getItem(DESKTOP_ALERTS_STORAGE_KEY);
    if (saved === '1' && window.Notification.permission === 'granted') {
      setBrowserAlertsEnabled(true);
    }
  }, []);

  const showDesktopNotification = useCallback((title: string, body: string) => {
    if (
      !browserAlertsEnabledRef.current ||
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      window.Notification.permission !== 'granted'
    ) {
      return;
    }
    try {
      new window.Notification(title, {
        body,
        tag: `exportops-${Date.now()}`,
      });
    } catch {
      // Ignore browser notification restrictions
    }
  }, []);

  const enableBrowserAlerts = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    let perm = window.Notification.permission;
    if (perm === 'default') {
      perm = await window.Notification.requestPermission();
    }
    if (perm === 'granted') {
      window.localStorage.setItem(DESKTOP_ALERTS_STORAGE_KEY, '1');
      setBrowserAlertsEnabled(true);
      notify('Desktop notifications enabled', 'success');
      return true;
    }
    notify('Browser blocked desktop notifications — check site permissions', 'error');
    return false;
  }, [notify]);

  const disableBrowserAlerts = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(DESKTOP_ALERTS_STORAGE_KEY, '0');
    }
    setBrowserAlertsEnabled(false);
    notify('Desktop notifications paused', 'info');
  }, [notify]);

  const scheduleRouteRefresh = useCallback(() => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = setTimeout(() => {
      router.refresh();
      setLastSyncedAt(new Date().toISOString());
    }, 600);
  }, [router]);

  const applyPendingOverrides = useCallback((items: LiveAlertItem[]) => {
    const now = Date.now();
    const overrides = pendingOverridesRef.current;
    for (const [key, entry] of overrides.entries()) {
      if (entry.expiresAt <= now) {
        overrides.delete(key);
      }
    }
    if (overrides.size === 0) return items;
    return items.map((item) => {
      const ov = overrides.get(item.id);
      return ov ? { ...item, read_at: ov.read_at } : item;
    });
  }, []);

  const refreshNotifications = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as {
        alerts?: LiveAlertItem[];
        unread_count?: number;
      };
      const sorted = sortLiveAlertsDesc(applyPendingOverrides(json.alerts ?? []));
      setAlerts(sorted);
      const visibleUnread = sorted.filter((a) => !a.read_at).length;
      const serverUnread = Number(json.unread_count ?? visibleUnread);
      const hasPendingOverrides = pendingOverridesRef.current.size > 0;
      setUnreadCount(hasPendingOverrides ? visibleUnread : Math.max(visibleUnread, serverUnread));
      setHasLoaded(true);
      setLastSyncedAt(new Date().toISOString());
    } catch {
      // Non-fatal network hiccup
    } finally {
      setRefreshing(false);
    }
  }, [applyPendingOverrides]);

  const markRead = useCallback(
    async (id: string) => {
      const target = alertsRef.current.find((a) => a.id === id);
      if (target && target.read_at) {
        return; // Already read — avoid redundant decrement/request
      }
      const nowIso = new Date().toISOString();
      pendingOverridesRef.current.set(id, { read_at: nowIso, expiresAt: Date.now() + 8_000 });
      setAlerts((prev) =>
        prev.map((a) => (a.id === id ? { ...a, read_at: a.read_at ?? nowIso } : a))
      );
      if (!target || !target.read_at) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }

      if (isDemoMode) return;
      try {
        const res = await fetch('/api/notifications/read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({ alert_id: id }),
        });
        if (!res.ok) {
          pendingOverridesRef.current.delete(id);
          void refreshNotifications();
        }
      } catch {
        pendingOverridesRef.current.delete(id);
        void refreshNotifications();
      }
    },
    [isDemoMode, refreshNotifications]
  );

  const markUnread = useCallback(
    async (id: string) => {
      const target = alertsRef.current.find((a) => a.id === id);
      if (target && !target.read_at) {
        return; // Already unread
      }
      pendingOverridesRef.current.set(id, { read_at: null, expiresAt: Date.now() + 8_000 });
      setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read_at: null } : a)));
      setUnreadCount((prev) => prev + 1);

      if (isDemoMode) return;
      try {
        const res = await fetch('/api/notifications/read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({ alert_id: id, unread: true }),
        });
        if (!res.ok) {
          pendingOverridesRef.current.delete(id);
          void refreshNotifications();
        }
      } catch {
        pendingOverridesRef.current.delete(id);
        void refreshNotifications();
      }
    },
    [isDemoMode, refreshNotifications]
  );

  const markAllRead = useCallback(async () => {
    const nowIso = new Date().toISOString();
    const currentAlerts = alertsRef.current;
    const platformKeys = currentAlerts
      .filter((a) => a.id.startsWith('platform-'))
      .map((a) => a.id);

    for (const item of currentAlerts) {
      pendingOverridesRef.current.set(item.id, {
        read_at: item.read_at ?? nowIso,
        expiresAt: Date.now() + 8_000,
      });
    }

    setAlerts((prev) => prev.map((a) => ({ ...a, read_at: a.read_at ?? nowIso })));
    setUnreadCount(0);

    if (isDemoMode) return;
    try {
      const res = await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ all: true, alert_keys: platformKeys }),
      });
      if (!res.ok) {
        pendingOverridesRef.current.clear();
        void refreshNotifications();
      }
    } catch {
      pendingOverridesRef.current.clear();
      void refreshNotifications();
    }
  }, [isDemoMode, refreshNotifications]);

  // Initial load + window focus / visibility sync
  useEffect(() => {
    void refreshNotifications();

    function onFocusOrVisible() {
      if (document.visibilityState === 'visible') {
        void refreshNotifications();
      }
    }
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [refreshNotifications, activeCompanyId]);

  // 1. Tenant Workspace Supabase Realtime WebSocket subscription
  useEffect(() => {
    if (isDemoMode) {
      setStatus('demo');
      return;
    }
    if (!activeCompanyId || !isSupabaseBrowserConfigured()) {
      setStatus(isPlatformAdmin ? 'live' : 'polling');
      return;
    }

    setStatus('connecting');
    const supabase = createClient();
    const filter = `company_id=eq.${activeCompanyId}`;

    const channel = supabase
      .channel(`workspace-live:${activeCompanyId}`)
      // Live in-app notifications table
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'alerts', filter },
        (payload) => {
          const eventType = payload.eventType;
          const nextRow = (payload.new as LiveAlertItem | undefined) ?? null;

          if (eventType === 'INSERT' && nextRow && nextRow.id) {
            const alreadyExists = alertsRef.current.some((item) => item.id === nextRow.id);
            setAlerts((prev) => sortLiveAlertsDesc([nextRow, ...prev]).slice(0, 50));
            if (!alreadyExists && !nextRow.read_at) {
              setUnreadCount((prev) => prev + 1);
            }
            const toast = formatRealtimeToast(
              'alerts',
              'INSERT',
              nextRow as unknown as Record<string, unknown>
            );
            if (toast) {
              notify(toast.message, toast.tone);
              showDesktopNotification('ExportOps Alert', toast.message);
            }
            setLastSyncedAt(new Date().toISOString());
          } else if (eventType === 'UPDATE' && nextRow && nextRow.id) {
            const ov = pendingOverridesRef.current.get(nextRow.id);
            const effectiveRow =
              ov && ov.expiresAt > Date.now() ? { ...nextRow, read_at: ov.read_at } : nextRow;
            setAlerts((prev) => {
              const updated = sortLiveAlertsDesc(
                prev.map((item) => (item.id === effectiveRow.id ? effectiveRow : item))
              );
              setUnreadCount(updated.filter((a) => !a.read_at).length);
              return updated;
            });
            setLastSyncedAt(new Date().toISOString());
          } else {
            void refreshNotifications();
          }
        }
      )
      // Live operational tables -> debounced server-component refresh
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shipments', filter },
        () => {
          scheduleRouteRefresh();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'documents', filter },
        (payload) => {
          const toast = formatRealtimeToast(
            'documents',
            payload.eventType,
            (payload.new as Record<string, unknown> | undefined) ?? null
          );
          if (toast) {
            notify(toast.message, toast.tone);
            showDesktopNotification('ExportOps Document Update', toast.message);
          }
          scheduleRouteRefresh();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'discrepancies', filter },
        () => {
          scheduleRouteRefresh();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'lcs', filter },
        () => {
          scheduleRouteRefresh();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bond_entries', filter },
        () => {
          scheduleRouteRefresh();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'billing_invoices', filter },
        () => {
          scheduleRouteRefresh();
        }
      )
      .subscribe((channelStatus) => {
        if (channelStatus === 'SUBSCRIBED') {
          setStatus('live');
        } else if (
          channelStatus === 'CHANNEL_ERROR' ||
          channelStatus === 'TIMED_OUT' ||
          channelStatus === 'CLOSED'
        ) {
          setStatus('polling');
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [
    activeCompanyId,
    isDemoMode,
    isPlatformAdmin,
    notify,
    refreshNotifications,
    scheduleRouteRefresh,
    showDesktopNotification,
  ]);

  // 2. Super Admin cross-tenant live pulse (runs across ALL workspace pages so
  // billing requests, upgrade requests, and failed OCR jobs notify immediately)
  useEffect(() => {
    if (isDemoMode || !isPlatformAdmin) return;

    let cancelled = false;

    async function pollAdminPulse() {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      try {
        const res = await fetch('/api/admin/pulse', { cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          fingerprint?: string;
          headline?: string | null;
          latest_invoice_id?: string;
          latest_request_id?: string;
          latest_audit?: { action: string; entity: string } | null;
        };
        if (!json.fingerprint) return;

        if (!activeCompanyId) {
          setStatus('live');
        }
        setLastSyncedAt(new Date().toISOString());

        const prevFp = lastPulseFingerprintRef.current;
        if (prevFp !== null && prevFp !== json.fingerprint) {
          void refreshNotifications();
          if (pathname.startsWith('/admin') || pathname.startsWith('/notifications')) {
            scheduleRouteRefresh();
          }

          const isNewInvoice =
            json.latest_invoice_id &&
            json.latest_invoice_id !== '0' &&
            json.latest_invoice_id !== lastPulseInvoiceIdRef.current;
          const isNewRequest =
            json.latest_request_id &&
            json.latest_request_id !== '0' &&
            json.latest_request_id !== lastPulseRequestIdRef.current;

          if (isNewInvoice && json.headline) {
            notify(`New billing request — ${json.headline}`, 'info');
            showDesktopNotification('ExportOps Billing Request', json.headline);
          } else if (isNewRequest && json.headline) {
            notify(json.headline, 'info');
            showDesktopNotification('ExportOps Upgrade Request', json.headline);
          }
        }

        lastPulseFingerprintRef.current = json.fingerprint;
        lastPulseInvoiceIdRef.current = json.latest_invoice_id ?? '0';
        lastPulseRequestIdRef.current = json.latest_request_id ?? '0';
      } catch {
        // Non-fatal
      }
    }

    void pollAdminPulse();
    const interval = setInterval(() => {
      void pollAdminPulse();
    }, 6_000);

    function onResume() {
      if (document.visibilityState === 'visible') {
        void pollAdminPulse();
      }
    }
    window.addEventListener('focus', onResume);
    document.addEventListener('visibilitychange', onResume);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener('focus', onResume);
      document.removeEventListener('visibilitychange', onResume);
    };
  }, [
    activeCompanyId,
    isDemoMode,
    isPlatformAdmin,
    notify,
    pathname,
    refreshNotifications,
    scheduleRouteRefresh,
    showDesktopNotification,
  ]);

  // 3. Safety fallback poll if WebSocket is in polling mode (every 30s)
  useEffect(() => {
    if (isDemoMode || status !== 'polling') return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void refreshNotifications();
      }
    }, 30_000);
    return () => clearInterval(timer);
  }, [isDemoMode, refreshNotifications, status]);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  return (
    <RealtimeContext.Provider
      value={{
        alerts,
        unreadCount,
        status,
        refreshing,
        hasLoaded,
        lastSyncedAt,
        browserAlertsSupported,
        browserAlertsEnabled,
        enableBrowserAlerts,
        disableBrowserAlerts,
        refreshNotifications,
        markRead,
        markUnread,
        markAllRead,
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime() {
  return useContext(RealtimeContext);
}
