'use client';

import React, { useState } from 'react';
import {
  BarChart3,
  CalendarCheck,
  Inbox,
  Package,
  Settings,
  Users,
} from 'lucide-react';
import AdminSideNav, { type AdminNavGroup } from '@/components/admin/AdminSideNav';

const DEMO_GROUPS: readonly AdminNavGroup[] = [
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

const DEMO_CONTENT: Record<string, { title: string; summary: string }> = {
  inquiries: {
    title: 'Inquiries',
    summary: '3 open customer inquiries awaiting review (sample preview content).',
  },
  bookings: {
    title: 'Bookings',
    summary: 'Upcoming confirmed bookings and dispatch schedule (sample preview content).',
  },
  members: {
    title: 'Members',
    summary: 'Directory of registered workspace members and roles (sample preview content).',
  },
  products: {
    title: 'Products',
    summary: 'Active plans and export compliance modules (sample preview content).',
  },
  reports: {
    title: 'Reports',
    summary: 'Monthly throughput, compliance pass rates, and audit exports (sample preview content).',
  },
  settings: {
    title: 'Settings',
    summary: 'Organization defaults, billing channels, and notifications (sample preview content).',
  },
};

export default function AdminNavDemo() {
  const [activeId, setActiveId] = useState<string>('inquiries');
  const current = DEMO_CONTENT[activeId] ?? DEMO_CONTENT.inquiries;

  return (
    <div className="flex min-h-screen bg-app text-ink-1">
      <AdminSideNav
        groups={DEMO_GROUPS}
        activeId={activeId}
        onSelect={setActiveId}
        brandTitle="Admin"
        brandHref="/dev/ui/admin-nav"
      />

      <main className="min-w-0 flex-1 p-8 space-y-6">
        <div className="space-y-1.5 border-b border-line pb-5">
          <h1 className="text-2xl font-bold font-display tracking-[-0.025em] text-ink-1">
            {current.title}
          </h1>
          <p className="text-sm text-ink-2">{current.summary}</p>
        </div>

        <div className="rounded-2xl border border-line bg-surface-1 p-6 space-y-2">
          <h2 className="text-sm font-semibold text-ink-1">Active section: {current.title}</h2>
          <p className="text-sm text-ink-3">
            Select any item in the pinned 224px left navigation to inspect active background, bold
            text, left accent line, and aria-current=&quot;page&quot; synchronization.
          </p>
        </div>
      </main>
    </div>
  );
}
