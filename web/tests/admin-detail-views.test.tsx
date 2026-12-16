import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import AdminShipmentView from '@/components/admin/AdminShipmentView';
import BillingInvoiceView from '@/components/workspace/BillingInvoiceView';

describe('AdminShipmentView', () => {
  const html = renderToStaticMarkup(
    React.createElement(AdminShipmentView, {
      shipment: {
        id: 'shp-1',
        reference: 'SHIP-2026-0412',
        company_name: 'Rahman Apparels Ltd.',
        buyer_name: 'মেসার্স রহমান',
        port_of_loading: 'Chattogram',
        port_of_discharge: 'Hamburg',
        planned_ship_date: '2026-12-20',
        status: 'in_review',
        notes: null,
        created_at: '2026-12-01T04:00:00Z',
      },
      documents: [
        { id: 'd1', doc_type: 'invoice', status: 'confirmed', original_filename: 'ci.pdf', created_at: '2026-12-01T04:00:00Z' },
      ],
      findings: [
        { id: 'f1', rule_id: 'R13', severity: 'error', title: 'Quantity mismatch', status: 'open' },
        { id: 'f2', rule_id: 'R02', severity: 'warning', title: 'Amount near limit', status: 'resolved' },
      ],
    }),
  );

  it('shows the shipment in the admin portal with a way back to admin shipments', () => {
    expect(html).toContain('SHIP-2026-0412');
    expect(html).toContain('Rahman Apparels Ltd.');
    expect(html).toContain('href="/admin?tab=operations"');
    expect(html).not.toContain('/settings');
  });

  it('lists documents by label and only open findings', () => {
    expect(html).toContain('Commercial Invoice');
    expect(html).toContain('Open findings (1)');
    expect(html).toContain('Quantity mismatch');
    expect(html).not.toContain('Amount near limit');
  });
});

describe('BillingInvoiceView', () => {
  it('renders the invoice with the back link the page chooses', () => {
    const html = renderToStaticMarkup(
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
        billedCompany: { id: 'c1', name: 'Rahman Apparels', legal_name: null, bin_vat_number: null, billing_email: 'ops@example.com' },
        backHref: '/admin?tab=billing',
        backLabel: 'Back to Admin Billing',
      }),
    );
    expect(html).toContain('EXP-2026-0007');
    expect(html).toContain('Rahman Apparels');
    expect(html).toContain('/admin?tab=billing');
    expect(html).toContain('Back to Admin Billing');
  });
});
