import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import AdminInquiriesTable, { type InquiryRow } from '@/components/admin/AdminInquiriesTable';

const ROWS: readonly InquiryRow[] = [
  {
    id: 'inq-1',
    receivedDate: 'Nov 13',
    name: 'Emma Carter',
    details: 'Question about bulk LC upload limits.',
    status: 'open',
    owner: 'Sajid Islam',
  },
  {
    id: 'inq-2',
    receivedDate: 'Nov 11',
    name: 'Farhana Akter',
    details: 'Seat addition follow-up.',
    status: 'replied',
    owner: 'Commercial Desk',
  },
  {
    id: 'inq-3',
    receivedDate: 'Nov 8',
    name: 'Kenji Sato',
    details: 'Completed RLS isolation review.',
    status: 'closed',
  },
];

describe('AdminInquiriesTable', () => {
  it('renders heading with count, 5 columns, aria-describedby on Edit/Reply, and named menu trigger on every row', () => {
    const html = renderToStaticMarkup(
      React.createElement(AdminInquiriesTable, {
        items: ROWS,
        heading: 'Inquiries',
        headingLevel: 'h1',
      }),
    );

    expect(html).toContain('>Inquiries<');
    expect(html).toContain('data-testid="inquiries-count"');
    for (const col of ['Received date', 'Name', 'Details', 'Status', 'Actions']) {
      expect(html).toContain(col);
    }

    for (const row of ROWS) {
      expect(html).toContain(`id="inquiry-name-${row.id}"`);
      expect(html).toContain(`aria-describedby="inquiry-name-${row.id}"`);
      expect(html).toContain(`aria-label="Other actions for ${row.name}"`);
    }

    // Exact same number of Edit, Reply, and More buttons across all 3 rows regardless of status
    expect(html.match(/>Edit</g) ?? []).toHaveLength(ROWS.length);
    expect(html.match(/>Reply</g) ?? []).toHaveLength(ROWS.length);
    expect(html.match(/aria-label="Other actions for /g) ?? []).toHaveLength(ROWS.length);
  });
});
