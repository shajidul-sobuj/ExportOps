import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Page files rely on the Next.js automatic JSX runtime; Vitest compiles classic JSX.
(globalThis as { React?: typeof React }).React = React;

/**
 * Access rules for the Platform Admin detail pages and the customer invoice page:
 * service-role reads only after the admin guard, customers only see their own invoice,
 * and admins are sent to /admin/... instead of company settings.
 */
const mocks = vi.hoisted(() => ({
  getAuthContext: vi.fn(),
  createAdminClient: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));
vi.mock('@/lib/auth/tenancy', () => ({ getAuthContext: mocks.getAuthContext }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }));

import AdminInvoicePage from '@/app/(workspace)/admin/invoices/[id]/page';
import AdminShipmentPage from '@/app/(workspace)/admin/shipments/[id]/page';
import BillingInvoicePage from '@/app/(workspace)/settings/invoices/[id]/page';

/** Chainable Supabase query stub: every filter returns itself; awaiting or maybeSingle resolves `result`. */
function query(result: { data: unknown; error?: unknown }, calls: Array<[string, unknown]> = []) {
  const q: Record<string, unknown> = {};
  for (const m of ['select', 'order']) q[m] = () => q;
  q.eq = (col: string, val: unknown) => {
    calls.push([col, val]);
    return q;
  };
  q.maybeSingle = async () => ({ error: null, ...result });
  q.then = (resolve: (v: unknown) => void) => resolve({ error: null, ...result });
  return q;
}

const params = (id: string) => Promise.resolve({ id });
const ADMIN = { user: { id: 'u1', email: 'admin@example.com' }, isPlatformAdmin: true, activeCompany: null };
const COMPANY = { id: 'co-1', name: 'Rahman Apparels', legal_name: null, bin_vat_number: null, billing_email: null };
const MEMBER = { user: { id: 'u2', email: 'ops@example.com' }, isPlatformAdmin: false, activeCompany: COMPANY };

beforeEach(() => {
  vi.clearAllMocks();
});

describe.each([
  ['/admin/invoices/[id]', AdminInvoicePage, '/admin/invoices/inv-1'],
  ['/admin/shipments/[id]', AdminShipmentPage, '/admin/shipments/inv-1'],
] as const)('%s guard', (_name, Page, path) => {
  it('sends signed-out visitors to login', async () => {
    mocks.getAuthContext.mockResolvedValue(null);
    await expect(Page({ params: params('inv-1') })).rejects.toThrow(`REDIRECT:/login?next=${path}`);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it('never opens the service-role client for a non-admin', async () => {
    mocks.getAuthContext.mockResolvedValue(MEMBER);
    await expect(Page({ params: params('inv-1') })).rejects.toThrow('REDIRECT:/dashboard');
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it('returns 404 for an admin when the row does not exist', async () => {
    mocks.getAuthContext.mockResolvedValue(ADMIN);
    mocks.createAdminClient.mockReturnValue({ from: () => query({ data: null }) });
    await expect(Page({ params: params('missing') })).rejects.toThrow('NOT_FOUND');
  });
});

describe('/admin/shipments/[id]', () => {
  it('renders for an admin and fails loudly if related rows cannot load', async () => {
    mocks.getAuthContext.mockResolvedValue(ADMIN);
    const shipment = { id: 's1', company_id: 'co-1', reference: 'SHIP-1', status: 'draft', created_at: '2026-12-01' };
    mocks.createAdminClient.mockReturnValue({
      from: (table: string) =>
        table === 'shipments' ? query({ data: shipment }) : query({ data: [{ name: 'Rahman' }] }),
    });
    await expect(AdminShipmentPage({ params: params('s1') })).resolves.toBeTruthy();

    mocks.createAdminClient.mockReturnValue({
      from: (table: string) =>
        table === 'shipments'
          ? query({ data: shipment })
          : query({ data: null, error: { code: 'PGRST000' } }),
    });
    await expect(AdminShipmentPage({ params: params('s1') })).rejects.toThrow(/Could not load/);
  });
});

describe('/settings/invoices/[id] (customer)', () => {
  const sp = Promise.resolve({});

  it('reads only the active company’s invoice', async () => {
    mocks.getAuthContext.mockResolvedValue(MEMBER);
    const calls: Array<[string, unknown]> = [];
    mocks.createClient.mockResolvedValue({
      from: () => query({ data: { id: 'inv-1', invoice_number: 'EXP-1', plan: 'starter', status: 'pending' } }, calls),
    });
    await expect(BillingInvoicePage({ params: params('inv-1'), searchParams: sp })).resolves.toBeTruthy();
    expect(calls).toContainEqual(['company_id', 'co-1']);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it('gives a customer 404 for an invoice outside their company', async () => {
    mocks.getAuthContext.mockResolvedValue(MEMBER);
    mocks.createClient.mockResolvedValue({ from: () => query({ data: null }) });
    await expect(BillingInvoicePage({ params: params('other'), searchParams: sp })).rejects.toThrow('NOT_FOUND');
  });

  it('sends a Platform Admin to the admin invoice page instead of company settings', async () => {
    mocks.getAuthContext.mockResolvedValue(ADMIN);
    await expect(BillingInvoicePage({ params: params('inv-9'), searchParams: sp })).rejects.toThrow(
      'REDIRECT:/admin/invoices/inv-9',
    );

    mocks.getAuthContext.mockResolvedValue({ ...ADMIN, activeCompany: COMPANY });
    mocks.createClient.mockResolvedValue({ from: () => query({ data: null }) });
    await expect(BillingInvoicePage({ params: params('inv-9'), searchParams: sp })).rejects.toThrow(
      'REDIRECT:/admin/invoices/inv-9',
    );
  });
});
