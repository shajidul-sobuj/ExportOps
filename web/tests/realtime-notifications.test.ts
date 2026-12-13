import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthContext: vi.fn(),
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
}));

vi.mock('@/lib/auth/tenancy', () => ({
  getAuthContext: mocks.getAuthContext,
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: mocks.createClient,
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: mocks.createAdminClient,
}));

import { emitWorkspaceNotification } from '@/lib/alerts/emit';
import { GET as getNotifications } from '@/app/api/notifications/route';
import { POST as postNotificationsRead } from '@/app/api/notifications/read/route';
import { GET as getAdminPulse } from '@/app/api/admin/pulse/route';
import {
  formatRealtimeToast,
  sortLiveAlertsDesc,
} from '@/components/workspace/RealtimeProvider';
import { formatRelativeDhakaTime, getDhakaTimeBucket } from '@/lib/format';

const COMPANY_ID = '22222222-2222-4222-8222-222222222222';

describe('Real-Time Updates & Live Notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('emitWorkspaceNotification inserts a real-time alert row with unique dedupe_key', async () => {
    const insertMock = vi.fn().mockResolvedValue({ error: null });
    const fakeClient = {
      from: vi.fn().mockReturnValue({ insert: insertMock }),
    };

    const ok = await emitWorkspaceNotification({
      companyId: COMPANY_ID,
      kind: 'shipment_created',
      severity: 'info',
      shipmentId: '11111111-1111-4111-8111-111111111111',
      message: 'New shipment EXP-100 created.',
      client: fakeClient,
    });

    expect(ok).toBe(true);
    expect(fakeClient.from).toHaveBeenCalledWith('alerts');
    expect(insertMock).toHaveBeenCalledTimes(1);
    const payload = insertMock.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(payload.company_id).toBe(COMPANY_ID);
    expect(payload.kind).toBe('shipment_created');
    expect(String(payload.dedupe_key)).toMatch(/^rt:shipment_created:/);
  });

  it('emitWorkspaceNotification fails gracefully without throwing if DB rejects', async () => {
    const fakeClient = {
      from: vi.fn().mockImplementation(() => {
        throw new Error('connection dropped');
      }),
    };

    const ok = await emitWorkspaceNotification({
      companyId: COMPANY_ID,
      kind: 'billing_update',
      message: 'Invoice issued',
      client: fakeClient,
    });

    expect(ok).toBe(false);
  });

  it('GET /api/notifications returns workspace alerts for company users', async () => {
    mocks.getAuthContext.mockResolvedValue({
      user: { id: 'u1', email: 'ops@factory.bd' },
      activeCompany: { id: COMPANY_ID, name: 'Factory Ltd', plan: 'starter' },
      role: 'owner',
      isPlatformAdmin: false,
    });

    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn((cols: string) => {
          if (cols === '*') {
            return {
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue({
                    data: [
                      {
                        id: 'a1',
                        kind: 'shipment_created',
                        severity: 'info',
                        message: 'New shipment EXP-1 created.',
                        read_at: null,
                        created_at: '2026-12-10T10:00:00Z',
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            };
          }
          return {
            eq: vi.fn().mockReturnValue({
              is: vi.fn().mockResolvedValue({ count: 1 }),
            }),
          };
        }),
      }),
    });

    const res = await getNotifications();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.mode).toBe('workspace');
    expect(json.unread_count).toBe(1);
    expect(json.alerts).toHaveLength(1);
  });

  it('GET /api/notifications serves pending customer billing alerts to Platform Admin even when admin has a sandbox workspace', async () => {
    mocks.getAuthContext.mockResolvedValue({
      user: { id: 'admin1', email: 'founder@exportops.app' },
      activeCompany: { id: COMPANY_ID, name: 'Admin Sandbox', plan: 'pilot' },
      role: 'owner',
      isPlatformAdmin: true,
    });

    mocks.createClient.mockResolvedValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn((cols: string) => {
          if (cols === '*') {
            return {
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue({ data: [], error: null }),
                }),
              }),
            };
          }
          return {
            eq: vi.fn().mockReturnValue({
              is: vi.fn().mockResolvedValue({ count: 0 }),
            }),
          };
        }),
      }),
    });

    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'companies') {
          return {
            select: vi.fn().mockResolvedValue({
              data: [{ id: 'cust-1', name: 'Apex Knitwear Ltd' }],
            }),
          };
        }
        if (table === 'billing_invoices') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue({
                    data: [
                      {
                        id: 'inv1',
                        company_id: 'cust-1',
                        invoice_number: 'EO-INV-1',
                        plan: 'starter',
                        currency: 'BDT',
                        amount: 12000,
                        payment_method: 'bank_transfer',
                        issued_at: '2026-12-10T10:15:00Z',
                      },
                    ],
                  }),
                }),
              }),
            }),
          };
        }
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({ data: [] }),
              }),
            }),
            order: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue({ data: [] }),
            }),
          }),
        };
      }),
    });

    const res = await getNotifications();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.mode).toBe('platform_admin');
    expect(json.unread_count).toBe(1);
    expect(json.alerts[0].message).toContain('Apex Knitwear Ltd');
    expect(json.alerts[0].message).toContain('EO-INV-1');
    expect(json.alerts[0].href).toBe('/admin?tab=billing');
  });

  it('GET /api/admin/pulse blocks non-admins with 403 and returns live billing fingerprint for admins', async () => {
    mocks.getAuthContext.mockResolvedValue({
      user: { id: 'u2', email: 'member@factory.bd' },
      isPlatformAdmin: false,
    });
    const denied = await getAdminPulse();
    expect(denied.status).toBe(403);

    mocks.getAuthContext.mockResolvedValue({
      user: { id: 'admin1', email: 'founder@exportops.app' },
      isPlatformAdmin: true,
    });
    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'audit_log') {
          return {
            select: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: 42,
                      action: 'billing.invoice_created',
                      entity: 'billing_invoice',
                      created_at: '2026-12-10T10:20:00Z',
                    },
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'billing_invoices') {
          return {
            select: vi.fn((_cols: string, opts?: { head?: boolean }) => {
              if (opts?.head) {
                return { eq: vi.fn().mockResolvedValue({ count: 2 }) };
              }
              return {
                eq: vi.fn().mockReturnValue({
                  order: vi.fn().mockReturnValue({
                    limit: vi.fn().mockReturnValue({
                      maybeSingle: vi.fn().mockResolvedValue({
                        data: {
                          id: 'inv-99',
                          company_id: 'cust-1',
                          invoice_number: 'EO-INV-99',
                          plan: 'starter',
                          currency: 'BDT',
                          amount: 12000,
                          issued_at: '2026-12-10T10:20:00Z',
                        },
                      }),
                    }),
                  }),
                }),
              };
            }),
          };
        }
        if (table === 'plan_requests') {
          return {
            select: vi.fn((_cols: string, opts?: { head?: boolean }) => {
              if (opts?.head) {
                return { eq: vi.fn().mockResolvedValue({ count: 1 }) };
              }
              return {
                eq: vi.fn().mockReturnValue({
                  order: vi.fn().mockReturnValue({
                    limit: vi.fn().mockReturnValue({
                      maybeSingle: vi.fn().mockResolvedValue({ data: null }),
                    }),
                  }),
                }),
              };
            }),
          };
        }
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ count: 2 }),
            then: (resolve: (val: { count: number }) => void) => resolve({ count: 5 }),
          }),
        };
      }),
    });

    const okRes = await getAdminPulse();
    const json = await okRes.json();

    expect(okRes.status).toBe(200);
    expect(json.fingerprint).toBe('42:inv-99:0:5:2:1:2:5');
    expect(json.latest_invoice_id).toBe('inv-99');
    expect(json.headline).toContain('EO-INV-99');
  });

  it('formatRealtimeToast produces clean messages for alert inserts and document OCR updates', () => {
    expect(
      formatRealtimeToast('alerts', 'INSERT', {
        message: 'LC expires in 7 days',
        severity: 'error',
      })
    ).toEqual({ message: 'LC expires in 7 days', tone: 'error' });

    expect(
      formatRealtimeToast('documents', 'UPDATE', {
        status: 'needs_review',
        original_filename: 'INV-01.pdf',
      })
    ).toEqual({
      message: 'OCR complete — INV-01.pdf is ready for review',
      tone: 'success',
    });

    expect(
      formatRealtimeToast('documents', 'UPDATE', {
        status: 'failed',
        original_filename: 'BL-02.jpg',
      })
    ).toEqual({
      message: 'OCR failed for BL-02.jpg',
      tone: 'error',
    });

    expect(formatRealtimeToast('shipments', 'UPDATE', { status: 'draft' })).toBeNull();
  });

  it('POST /api/notifications/read persists platform-* read & unread state in notification_reads', async () => {
    const upsertMock = vi.fn().mockResolvedValue({ error: null });
    const deleteEqKey = vi.fn().mockResolvedValue({ error: null });
    const deleteEqUser = vi.fn().mockReturnValue({ eq: deleteEqKey });
    const deleteMock = vi.fn().mockReturnValue({ eq: deleteEqUser });

    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'notification_reads') {
          return { upsert: upsertMock, delete: deleteMock };
        }
        return {};
      }),
    });

    // Non-admin cannot mark platform-* read
    mocks.getAuthContext.mockResolvedValueOnce({
      user: { id: 'u2', email: 'member@factory.bd' },
      activeCompany: { id: COMPANY_ID, name: 'Factory', plan: 'starter' },
      isPlatformAdmin: false,
    });
    const forbidden = await postNotificationsRead(
      new NextRequest('http://localhost/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alert_id: 'platform-inv-123' }),
      })
    );
    expect(forbidden.status).toBe(403);

    // Company-less Platform Admin can mark platform-* read and unread
    mocks.getAuthContext.mockResolvedValue({
      user: { id: 'admin1', email: 'founder@exportops.app' },
      activeCompany: null,
      isPlatformAdmin: true,
    });

    const readRes = await postNotificationsRead(
      new NextRequest('http://localhost/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alert_id: 'platform-inv-123' }),
      })
    );
    expect(readRes.status).toBe(200);
    expect(upsertMock).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: 'admin1', alert_key: 'platform-inv-123' }),
      { onConflict: 'user_id,alert_key' }
    );

    const unreadRes = await postNotificationsRead(
      new NextRequest('http://localhost/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alert_id: 'platform-inv-123', unread: true }),
      })
    );
    expect(unreadRes.status).toBe(200);
    expect(deleteEqKey).toHaveBeenCalledWith('alert_key', 'platform-inv-123');
  });

  it('GET /api/notifications respects persisted notification_reads so seen platform alerts never reappear unread', async () => {
    mocks.getAuthContext.mockResolvedValue({
      user: { id: 'admin1', email: 'founder@exportops.app' },
      activeCompany: null,
      isPlatformAdmin: true,
    });

    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'notification_reads') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({
                  data: [{ alert_key: 'platform-inv-inv1', read_at: '2026-12-10T10:30:00Z' }],
                }),
              }),
            }),
          };
        }
        if (table === 'companies') {
          return {
            select: vi.fn().mockResolvedValue({
              data: [{ id: 'cust-1', name: 'Apex Knitwear Ltd' }],
            }),
          };
        }
        if (table === 'billing_invoices') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue({
                    data: [
                      {
                        id: 'inv1',
                        company_id: 'cust-1',
                        invoice_number: 'EO-INV-1',
                        plan: 'starter',
                        currency: 'BDT',
                        amount: 12000,
                        payment_method: 'bank_transfer',
                        issued_at: '2026-12-10T10:15:00Z',
                      },
                    ],
                  }),
                }),
              }),
            }),
          };
        }
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({ data: [] }),
              }),
            }),
            order: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue({ data: [] }),
            }),
          }),
        };
      }),
    });

    const res = await getNotifications();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.alerts).toHaveLength(1);
    expect(json.alerts[0].read_at).toBe('2026-12-10T10:30:00Z');
    expect(json.unread_count).toBe(0);
  });

  it('orders notifications strictly newest-first and computes accurate Asia/Dhaka relative time & buckets', () => {
    const sorted = sortLiveAlertsDesc([
      {
        id: 'old',
        kind: 'shipment_created',
        severity: 'info',
        shipment_id: null,
        lc_id: null,
        bond_entry_id: null,
        due_date: null,
        message: 'Older',
        read_at: null,
        created_at: '2026-12-13T08:00:00Z',
      },
      {
        id: 'newest',
        kind: 'document_ready',
        severity: 'info',
        shipment_id: null,
        lc_id: null,
        bond_entry_id: null,
        due_date: null,
        message: 'Newest',
        read_at: null,
        created_at: '2026-12-13T08:45:00Z',
      },
      {
        id: 'mid',
        kind: 'billing_update',
        severity: 'warning',
        shipment_id: null,
        lc_id: null,
        bond_entry_id: null,
        due_date: null,
        message: 'Middle',
        read_at: null,
        created_at: '2026-12-13T08:20:00Z',
      },
    ]);

    expect(sorted.map((a) => a.id)).toEqual(['newest', 'mid', 'old']);

    const now = new Date('2026-12-13T09:00:00Z'); // 15:00 BST
    expect(formatRelativeDhakaTime('2026-12-13T08:59:40Z', now)).toBe('Just now');
    expect(formatRelativeDhakaTime('2026-12-13T08:55:00Z', now)).toBe('5m ago');
    expect(getDhakaTimeBucket('2026-12-13T08:00:00Z', now)).toBe('Today');
    expect(getDhakaTimeBucket('2026-12-12T08:00:00Z', now)).toBe('Yesterday');
    expect(getDhakaTimeBucket('2026-12-09T08:00:00Z', now)).toBe('This Week');
    expect(getDhakaTimeBucket('2026-11-20T08:00:00Z', now)).toBe('Earlier');
  });
});
