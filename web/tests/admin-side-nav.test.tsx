import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BarChart3,
  CalendarCheck,
  Inbox,
  Package,
  Settings,
  Users,
} from 'lucide-react';
import AdminSideNav, { type AdminNavGroup } from '@/components/admin/AdminSideNav';

const SAMPLE_GROUPS: readonly AdminNavGroup[] = [
  {
    id: 'inbox',
    heading: 'Inbox',
    items: [
      { id: 'inquiries', label: 'Inquiries', icon: Inbox, openCount: 3 },
      { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
    ],
  },
  {
    id: 'customers',
    heading: 'Customers',
    items: [
      { id: 'members', label: 'Members', icon: Users },
      { id: 'products', label: 'Products', icon: Package },
    ],
  },
  {
    id: 'other',
    heading: 'Other',
    items: [
      { id: 'reports', label: 'Reports', icon: BarChart3 },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

describe('AdminSideNav', () => {
  it('renders pinned 224px sidebar with logo+Admin, Main menu nav, 2-level hierarchy, icons, 3 open count, and aria-current="page"', () => {
    const html = renderToStaticMarkup(
      React.createElement(AdminSideNav, {
        groups: SAMPLE_GROUPS,
        activeId: 'inquiries',
        brandTitle: 'Admin',
      }),
    );

    // Width 224px + sticky pinning + Admin header + Main menu nav label
    expect(html).toContain('w-[224px]');
    expect(html).toContain('sticky');
    expect(html).toContain('>Admin<');
    expect(html).toContain('aria-label="Main menu"');

    // Two-level headings + items
    expect(html).toContain('>Inbox<');
    expect(html).toContain('>Customers<');
    expect(html).toContain('>Other<');
    for (const label of ['Inquiries', 'Bookings', 'Members', 'Products', 'Reports', 'Settings']) {
      expect(html).toContain(`>${label}<`);
    }

    // Count badge exposes "3 open" accessible text
    expect(html).toContain('3<span class="sr-only"> open</span>');

    // Active item carries aria-current="page", bold text, background, and left accent bar
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('font-bold');
    expect(html).toContain('before:left-0');
    expect(html).toContain('before:w-[3px]');

    // Only one item has aria-current="page"
    const currentMatches = html.match(/aria-current="page"/g) ?? [];
    expect(currentMatches).toHaveLength(1);
  });
});
