import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

const navMocks = vi.hoisted(() => ({
  searchParams: new URLSearchParams(),
  pathname: '/documents',
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => navMocks.pathname,
  useSearchParams: () => navMocks.searchParams,
}));

vi.mock('@/components/workspace/RealtimeProvider', () => ({
  sortLiveAlertsDesc: <T,>(items: T[]) => items,
  useRealtime: () => ({
    alerts: [],
    unreadCount: 0,
    hasLoaded: false,
    refreshing: false,
    status: 'live',
    browserAlertsSupported: false,
    browserAlertsEnabled: false,
    enableBrowserAlerts: vi.fn(),
    disableBrowserAlerts: vi.fn(),
    refreshNotifications: vi.fn(),
    markRead: vi.fn(),
    markUnread: vi.fn(),
    markAllRead: vi.fn(),
  }),
}));

import { LanguageProvider } from '@/components/domain/LanguageContext';
import { TooltipProvider } from '@/components/ui/tooltip';
import ReviewForm from '@/components/domain/ReviewForm';
import FindingCard from '@/components/domain/FindingCard';
import DocumentsHubClient from '@/components/workspace/DocumentsHubClient';
import ShipmentsListClient from '@/components/workspace/ShipmentsListClient';
import BondsClient from '@/components/workspace/BondsClient';
import SettingsWorkspaceClient from '@/components/workspace/SettingsWorkspaceClient';
import AuditLogClient from '@/components/workspace/AuditLogClient';
import BillingInvoiceView from '@/components/workspace/BillingInvoiceView';
import PrintReportToolbar from '@/components/workspace/PrintReportToolbar';
import NotificationsClient from '@/components/workspace/NotificationsClient';
import ShipmentExcelSheet from '@/components/workspace/ShipmentExcelSheet';

function withLocale(el: React.ReactElement, locale: 'en' | 'bn' = 'en') {
  return React.createElement(
    TooltipProvider,
    null,
    React.createElement(LanguageProvider, { initialLocale: locale, children: el })
  );
}

describe('Task U4: Core demo path UI/UX polish', () => {
  beforeEach(() => {
    navMocks.searchParams = new URLSearchParams();
    navMocks.pathname = '/documents';
  });

  it('shows AI reads -> You confirm -> Rules judge flow, confidence locate pill, Bengali leading, and en+bn line items in Review Studio', () => {
    const props = {
      documentId: 'doc-1',
      shipmentId: 'shp-1',
      shipmentReference: 'EXP-2026-041',
      docType: 'invoice' as const,
      status: 'needs_review' as const,
      originalFilename: 'INV-041.pdf',
      pageCount: 2,
      errorMessage: null,
      initialData: {
        invoice_number: 'INV-2026-041',
        seller_name: 'মেসার্স রহমান অ্যাপারেলস লিমিটেড',
        total_amount: 49500,
        currency: 'USD',
        line_items: [{ description: 'Cotton Knit Polo', style_number: 'ST-101', quantity: 5000, amount: 49500 }],
      },
      fieldBoxes: {
        invoice_number: { page: 1, x: 0.1, y: 0.12, w: 0.2, h: 0.04, score: 96.4 },
      },
      warnings: [],
    };

    const enHtml = renderToStaticMarkup(withLocale(React.createElement(ReviewForm, props), 'en'));
    expect(enHtml).toContain('1. AI reads draft');
    expect(enHtml).toContain('2. You confirm values');
    expect(enHtml).toContain('3. Rules judge');
    expect(enHtml).toContain('p.1 · 96%');
    expect(enHtml).toContain('Locate Invoice Number on page 1 (96% match)');
    expect(enHtml).toContain('font-bengali leading-relaxed');
    expect(enHtml).toContain('border-brand-fg/30 bg-brand-fg/10');
    expect(enHtml).not.toContain('border-white/30');
    expect(enHtml).not.toContain('transition-all');

    const bnHtml = renderToStaticMarkup(withLocale(React.createElement(ReviewForm, props), 'bn'));
    expect(bnHtml).toContain('1. এআই খসড়া পড়ে');
    expect(bnHtml).toContain('2. আপনি মান নিশ্চিত করেন');
    expect(bnHtml).toContain('3. রুল যাচাই করে');
    expect(bnHtml).toContain('পৃ.1 · 96%');
    expect(bnHtml).toContain('লাইন 1 মুছুন');

    const confirmedHtml = renderToStaticMarkup(
      withLocale(React.createElement(ReviewForm, { ...props, status: 'confirmed' }), 'en')
    );
    expect(confirmedHtml).toContain('/shipments/shp-1?tab=discrepancies');
    expect(confirmedHtml).toContain('View rule checks');
  });

  it('renders FindingCard with responsive side-by-side values, Bengali leading-relaxed, and no autoFocus', () => {
    const html = renderToStaticMarkup(
      withLocale(
        React.createElement(FindingCard, {
          finding: {
            id: 'f-1',
            rule_id: 'R07',
            severity: 'error',
            title: 'Beneficiary name mismatch',
            detail: 'Seller on invoice differs from LC beneficiary.',
            doc_a: 'doc-inv',
            field_a: 'invoice.seller_name',
            value_a: 'মেসার্স রহমান অ্যাপারেলস',
            doc_b: 'doc-lc',
            field_b: 'lc.beneficiary_name',
            value_b: 'Rahman Knitwear Ltd',
            status: 'open',
            created_at: '2026-12-10T04:00:00Z',
          },
          onStatusUpdated: vi.fn(),
        }),
        'en'
      )
    );

    expect(html).toContain('grid-cols-1 gap-3 sm:grid-cols-2');
    expect(html).toContain('font-bengali leading-relaxed');
    expect(html).toContain('tabular-nums');
    expect(html).toContain('/documents/doc-inv/review');
    expect(html).toContain('/documents/doc-lc/review');
    expect(html).not.toContain('autofocus');
  });

  it('renders DocumentsHubClient and ShipmentsListClient with mobile cards, tabular dates, and Bengali leading', () => {
    const docsHtml = renderToStaticMarkup(
      withLocale(
        React.createElement(DocumentsHubClient, {
          initialDocuments: [
            {
              id: 'd-1',
              shipment_id: 's-1',
              shipment_reference: 'EXP-2026-041',
              doc_type: 'invoice',
              status: 'needs_review',
              original_filename: 'রহমান-INV.pdf',
              size_bytes: 204800,
              page_count: 2,
              error_message: null,
              created_at: '2026-12-10T04:00:00Z',
            },
          ],
          shipments: [{ id: 's-1', reference: 'EXP-2026-041' }],
          canDelete: true,
        }),
        'en'
      )
    );
    expect(docsHtml).toContain('md:hidden');
    expect(docsHtml).toContain('font-bengali leading-relaxed');
    expect(docsHtml).toContain('10 Dec 2026');
    expect(docsHtml).toContain('aria-label="Download রহমান-INV.pdf"');

    const shipsHtml = renderToStaticMarkup(
      withLocale(
        React.createElement(ShipmentsListClient, {
          initialShipments: [
            {
              id: 's-1',
              reference: 'EXP-2026-041',
              buyer_name: 'নর্থউইন্ড রিটেইল',
              po_numbers: ['PO-4471'],
              status: 'in_progress',
              port_of_loading: 'Chattogram',
              port_of_discharge: 'Hamburg',
              planned_ship_date: '2026-12-28',
              lc_number: 'LC-9901',
              docs_confirmed: 1,
              docs_total: 2,
              open_errors: 1,
              open_warnings: 0,
              missing_docs: ['Packing List'],
              created_at: '2026-12-10T04:00:00Z',
            },
          ],
        }),
        'en'
      )
    );
    expect(shipsHtml).toContain('md:hidden');
    expect(shipsHtml).toContain('font-bengali leading-relaxed');
    expect(shipsHtml).toContain('28 Dec 2026');
  });

  it('renders BondsClient with semantic tokens, right-aligned tabular dates, and mobile cards', () => {
    const html = renderToStaticMarkup(
      withLocale(
        React.createElement(BondsClient, {
          lcs: [
            {
              id: 'lc-1',
              lc_number: 'LC-BD-2026-01',
              applicant_name: 'মেসার্স ক্রেতা',
              currency: 'USD',
              amount: 120000,
              tol_plus: 5,
              used: 45000,
              remaining: 75000,
              remaining_with_tolerance: 81000,
              expiry_date: '2027-01-15',
              latest_shipment_date: '2026-12-30',
              status: 'open',
            },
          ],
          bonds: [],
          shipments: [],
        }),
        'en'
      )
    );
    expect(html).toContain('lg:hidden');
    expect(html).toContain('font-bengali leading-relaxed');
    expect(html).toContain('15 Jan 2027');
    expect(html).not.toContain('autofocus');
  });

  it('renders Settings, Audit Log, Billing Invoice, Excel Sheet, Print Toolbar, and Notifications with a11y + AA contrast', () => {
    const settingsHtml = renderToStaticMarkup(
      withLocale(
        React.createElement(SettingsWorkspaceClient, {
          profile: { full_name: 'Tariq Hasan', phone: '+8801711000000' },
          company: {
            id: 'c-1',
            name: 'Rahman Apparels',
            legal_name: 'রহমান অ্যাপারেলস লিমিটেড',
            plan: 'starter',
            plan_expires_at: '2027-01-20T00:00:00Z',
          },
          role: 'owner',
          usage: { docs_processed: 12, shipments_created: 4 },
          limits: { shipmentsPerMonth: 50, docsPerMonth: 200, seats: 5 },
          seatsUsed: 2,
          initialInvoices: [
            {
              id: 'inv-1',
              invoice_number: 'INV-2026-0001',
              plan: 'starter',
              currency: 'BDT',
              amount: 6000,
              payment_method: 'bank_transfer',
              status: 'paid',
              issued_at: '2026-12-01T04:00:00Z',
              paid_at: '2026-12-02T04:00:00Z',
            },
          ],
        }),
        'en'
      )
    );
    expect(settingsHtml).toContain('aria-label="WhatsApp alert phone number"');
    expect(settingsHtml).toContain('aria-label="Confirm company name before deleting"');
    expect(settingsHtml).toContain('md:hidden');

    const auditHtml = renderToStaticMarkup(
      withLocale(
        React.createElement(AuditLogClient, {
          initialItems: [
            {
              id: '1',
              action: 'document.confirm',
              entity: 'document',
              entity_id: 'doc-12345678',
              actor: { kind: 'member', id: 'u-1', name: 'Tariq', email: 't@example.com' },
              created_at: '2026-12-10T04:00:00Z',
              details_preview: 'invoice_number',
            },
          ],
          initialNextCursor: null,
          initialHasMore: false,
        }),
        'en'
      )
    );
    expect(auditHtml).toContain('md:hidden');
    expect(auditHtml).toContain('BST');

    const invoiceHtml = renderToStaticMarkup(
      withLocale(
        React.createElement(BillingInvoiceView, {
          invoice: {
            id: 'inv-1',
            invoice_number: 'EXP-2026-0007',
            plan: 'starter',
            currency: 'BDT',
            amount: 6000,
            payment_method: 'bank_transfer',
            payment_reference: null,
            status: 'pending',
            notes: null,
            issued_at: '2026-12-01T04:00:00Z',
            paid_at: null,
          },
          billedCompany: { id: 'c-1', name: 'Rahman Apparels', legal_name: null, bin_vat_number: null, billing_email: 'ops@example.com' },
          backHref: '/settings',
          backLabel: 'Back to Settings',
        }),
        'en'
      )
    );
    expect(invoiceHtml).toContain('color-scheme:light');
    expect(invoiceHtml).toContain('text-[#8a5c00]');
    expect(invoiceHtml).not.toContain('text-warn');

    const toolbarBnHtml = renderToStaticMarkup(
      withLocale(React.createElement(PrintReportToolbar, { shipmentId: 's-1', reference: 'EXP-041' }), 'bn')
    );
    expect(toolbarBnHtml).toContain('EXP-041-এ ফিরে যান');
    expect(toolbarBnHtml).toContain('প্রিন্ট / PDF সংরক্ষণ');

    const notifHtml = renderToStaticMarkup(
      withLocale(
        React.createElement(NotificationsClient, {
          initialAlerts: [
            {
              id: 'a-1',
              kind: 'lc_expiry',
              severity: 'warning',
              message: 'এলসি মেয়াদ শেষ হতে 5 দিন বাকি',
              due_date: '2026-12-28',
              read_at: null,
              created_at: '2026-12-23T06:00:00Z',
              shipment_id: null,
              lc_id: 'lc-1',
              bond_entry_id: null,
            },
          ],
        }),
        'bn'
      )
    );
    expect(notifHtml).toContain('font-bengali leading-relaxed');
    expect(notifHtml).toContain('aria-live="polite"');

    const sheetHtml = renderToStaticMarkup(
      withLocale(
        React.createElement(ShipmentExcelSheet, {
          shipmentRef: 'EXP-041',
          buyerName: 'Buyer',
          plannedShipDate: '2026-12-28',
          initialRows: [
            {
              key: 'qty',
              label: 'Total Quantity',
              labelBn: 'মোট পরিমাণ',
              invoice: '5000',
              packingList: '5000',
              lc: '5000',
              blOrUd: '',
              status: 'match',
              note: 'Matches',
            },
          ],
        }),
        'bn'
      )
    );
    expect(sheetHtml).toContain('sticky left-0');
    expect(sheetHtml).toContain('পাস');
    expect(sheetHtml).not.toContain('border-white/15');
  });
});
