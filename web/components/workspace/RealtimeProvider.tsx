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

export interface LiveAlertItem {
  id: string;
  kind: string;
  severity: 'error' | 'warning' | 'info';
  shipment_id: string | null;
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
  lastSyncedAt: string | null;
  browserAlertsSupported: boolean;
  browserAlertsEnabled: boolean;
  enableBrowserAlerts: () => Promise<boolean>;
  disableBrowserAlerts: () => void;
  refreshNotifications: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const RealtimeContext = createContext<RealtimeContextValue>({
  alerts: [],
  unreadCount: 0,
  status: 'connecting',
  lastSyncedAt: null,
  browserAlertsSupported: false,
  browserAlertsEnabled: false,
  enableBrowserAlerts: async () => false,
  disableBrowserAlerts: () => {},
  refreshNotifications: async () => {},
  markRead: async () => {},
  markAllRead: async () => {},
});

const DESKTOP_ALERTS_STORAGE_KEY = 'exportops-desktop-alerts';

export function formatRealtimeToast(
  table: string,
  eventType: string,
  record: Record<string, unknown> | null
): { message: string; tone: 'success' | 'error' | 'info' } | null {
  if (!record) return null;

  if (table === 'alerts' && eventType === 'INSERT') {
    const msg = typeof record.message === 'string' ? record.message : 'New compliance alert';
    const sev = record.severity;
    return {
      message: msg,
      tone: sev === 'error' ? 'error' : sev === 'info' ? 'info' : 'info',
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
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [browserAlertsSupported, setBrowserAlertsSupported] = useState(false);
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState(false);

  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPulseFingerprintRef = useRef<string | null>(null);
  const lastPulseInvoiceIdRef = useRef<string | null>(null);
  const lastPulseRequestIdRef = useRef<string | null>(null);
  const browserAlertsEnabledRef = useRef(false);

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

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as {
        alerts?: LiveAlertItem[];
        unread_count?: number;
      };
      setAlerts(json.alerts ?? []);
      setUnreadCount(Number(json.unread_count ?? 0));
      setLastSyncedAt(new Date().toISOString());
    } catch {
      // Non-fatal network hiccup
    }
  }, []);

  const markRead = useCallback(
    async (id: string) => {
      const nowIso = new Date().toISOString();
      setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read_at: a.read_at ?? nowIso } : a)));
      setUnreadCount((prev) => Math.max(0, prev - 1));

      if (!activeCompanyId || id.startsWith('platform-')) return; // Platform feed items are synthetic read-only alerts
      try {
        await fetch('/api/notifications/read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ alert_id: id }),
        });
      } catch {
        void refreshNotifications();
      }
    },
    [activeCompanyId, refreshNotifications]
  );

  const markAllRead = useCallback(async () => {
    const nowIso = new Date().toISOString();
    setAlerts((prev) => prev.map((a) => ({ ...a, read_at: a.read_at ?? nowIso })));
    setUnreadCount(0);

    if (!activeCompanyId) return;
    try {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
    } catch {
      void refreshNotifications();
    }
  }, [activeCompanyId, refreshNotifications]);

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
            setAlerts((prev) => {
              if (prev.some((item) => item.id === nextRow.id)) return prev;
              return [nextRow, ...prev].slice(0, 30);
            });
            if (!nextRow.read_at) {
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
          } else if (json.latest_audit) {
            const msg = `Live update: ${json.latest_audit.action} (${json.latest_audit.entity})`;
            notify(msg, 'info');
            showDesktopNotification('ExportOps Super Admin', msg);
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
    }, 5_000);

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
        lastSyncedAt,
        browserAlertsSupported,
        browserAlertsEnabled,
        enableBrowserAlerts,
        disableBrowserAlerts,
        refreshNotifications,
        markRead,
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
