'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarCheck,
  Inbox,
  LayoutDashboard,
  Package,
  Settings,
  Users,
} from 'lucide-react';
import AdminSideNav, { type AdminNavGroup } from '@/components/admin/AdminSideNav';
import AdminOverviewDashboard, {
  type CategoryBarItem,
  type OverviewKpiCard,
  type RecentOrderItem,
  type TrendPoint,
} from '@/components/admin/AdminOverviewDashboard';
import AdminInquiriesTable, { type InquiryRow } from '@/components/admin/AdminInquiriesTable';

const SAMPLE_KPIS: readonly OverviewKpiCard[] = [
  {
    id: 'sales',
    label: 'Sales',
    value: '$48,260',
    direction: 'up',
    sentiment: 'good',
    changeText: 'Up 12% from last month',
    sparkline: [2840, 3120, 3050, 3490, 3810, 4120, 4480],
  },
  {
    id: 'orders',
    label: 'Orders',
    value: '342',
    direction: 'up',
    sentiment: 'good',
    changeText: 'Up 8% from last month',
    sparkline: [19, 22, 24, 23, 27, 30, 31],
  },
  {
    id: 'aov',
    label: 'Average order value',
    value: '$141.11',
    direction: 'down',
    sentiment: 'bad',
    changeText: 'Down 3% from last month',
    sparkline: [149, 148, 146, 145, 143, 142, 141],
  },
  {
    id: 'members',
    label: 'New members',
    value: '86',
    direction: 'up',
    sentiment: 'good',
    changeText: 'Up 15% from last month',
    sparkline: [4, 5, 6, 5, 7, 8, 9],
  },
];

const SAMPLE_TREND: readonly TrendPoint[] = [
  { label: 'Nov 1', value: 2840, formattedValue: '$2,840' },
  { label: 'Nov 2', value: 3120, formattedValue: '$3,120' },
  { label: 'Nov 3', value: 2980, formattedValue: '$2,980' },
  { label: 'Nov 4', value: 3420, formattedValue: '$3,420' },
  { label: 'Nov 5', value: 3690, formattedValue: '$3,690' },
  { label: 'Nov 6', value: 3510, formattedValue: '$3,510' },
  { label: 'Nov 7', value: 3940, formattedValue: '$3,940' },
  { label: 'Nov 8', value: 3820, formattedValue: '$3,820' },
  { label: 'Nov 9', value: 4180, formattedValue: '$4,180' },
  { label: 'Nov 10', value: 4050, formattedValue: '$4,050' },
  { label: 'Nov 11', value: 4310, formattedValue: '$4,310' },
  { label: 'Nov 12', value: 4120, formattedValue: '$4,120' },
  { label: 'Nov 13', value: 4280, formattedValue: '$4,280' },
];

const SAMPLE_CATEGORIES: readonly CategoryBarItem[] = [
  { id: 'knitwear', label: 'Knitwear & Basics', value: 19780, formattedValue: '$19,780', sharePct: 41 },
  { id: 'denim', label: 'Denim & Woven', value: 13510, formattedValue: '$13,510', sharePct: 28 },
  { id: 'outerwear', label: 'Outerwear', value: 9170, formattedValue: '$9,170', sharePct: 19 },
  { id: 'accessories', label: 'Accessories & Trims', value: 5800, formattedValue: '$5,800', sharePct: 12 },
];

const SAMPLE_ORDERS: readonly RecentOrderItem[] = [
  { id: 'ord-1', reference: 'ORD-1048', customer: 'Nordic Loom Retail', date: 'Nov 13', amount: '$420.00', status: 'Paid', statusTone: 'good' },
  { id: 'ord-2', reference: 'ORD-1047', customer: 'Harbor & Thread Co.', date: 'Nov 13', amount: '$285.50', status: 'Processing', statusTone: 'warn' },
  { id: 'ord-3', reference: 'ORD-1046', customer: 'Bayside Apparel', date: 'Nov 12', amount: '$640.00', status: 'Paid', statusTone: 'good' },
  { id: 'ord-4', reference: 'ORD-1045', customer: 'Kestrel Outfitters', date: 'Nov 12', amount: '$195.00', status: 'Refunded', statusTone: 'bad' },
  { id: 'ord-5', reference: 'ORD-1044', customer: 'Maple Street Goods', date: 'Nov 11', amount: '$512.00', status: 'Paid', statusTone: 'good' },
];

const INITIAL_INQUIRIES: InquiryRow[] = [
  {
    id: 'inq-1',
    receivedDate: 'Nov 13',
    name: 'Emma Carter',
    details: 'Question about bulk LC upload limits and Growth plan onboarding for two factories.',
    status: 'open',
    owner: 'Sajid Islam',
  },
  {
    id: 'inq-2',
    receivedDate: 'Nov 12',
    name: 'Tanvir Rahman',
    details: 'Requesting A4 Proforma Invoice in BDT for Starter plan bank transfer.',
    status: 'open',
    owner: 'Commercial Desk',
  },
  {
    id: 'inq-3',
    receivedDate: 'Nov 12',
    name: 'Hannah Lindqvist',
    details: 'Checking whether Bengali buyer stamps are preserved in Review Studio exports.',
    status: 'open',
    owner: 'Ferdowsi Yarin',
  },
  {
    id: 'inq-4',
    receivedDate: 'Nov 10',
    name: 'Farhana Akter',
    details: 'Follow-up on adding a fifth commercial coordinator seat to our workspace.',
    status: 'replied',
    owner: 'Sajid Islam',
  },
  {
    id: 'inq-5',
    receivedDate: 'Nov 8',
    name: 'Kenji Sato',
    details: 'Completed Enterprise security questionnaire and RLS isolation review.',
    status: 'closed',
    owner: 'Commercial Desk',
  },
];

const DEMO_CONTENT: Record<string, { title: string; summary: string }> = {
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
  const [activeId, setActiveId] = useState<string>('dashboard');
  const [inquiries, setInquiries] = useState<InquiryRow[]>(INITIAL_INQUIRIES);

  const openInquiriesCount = inquiries.filter((row) => row.status === 'open').length;

  const groups: readonly AdminNavGroup[] = useMemo(
    () => [
      {
        id: 'inbox',
        heading: 'Inbox',
        items: [
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'inquiries', label: 'Inquiries', icon: Inbox, openCount: openInquiriesCount },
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
    ],
    [openInquiriesCount],
  );

  const current = DEMO_CONTENT[activeId];

  return (
    <div className="flex min-h-screen bg-app text-ink-1">
      <AdminSideNav
        groups={groups}
        activeId={activeId}
        onSelect={setActiveId}
        brandTitle="Admin"
        brandHref="/dev/ui/admin-nav"
      />

      <main className="min-w-0 flex-1 p-6 lg:p-8">
        {activeId === 'dashboard' ? (
          <AdminOverviewDashboard
            heading="Dashboard"
            periodLabel="Nov 1 to Nov 13"
            sampleNotice="Sample admin preview data"
            kpis={SAMPLE_KPIS}
            trendTitle="Sales trend"
            trendPoints={SAMPLE_TREND}
            categoryTitle="Sales by category"
            categories={SAMPLE_CATEGORIES}
            recentTitle="Recent orders"
            recentOrders={SAMPLE_ORDERS}
            viewAllLabel="View all orders"
            onViewAll={() => setActiveId('bookings')}
          />
        ) : activeId === 'inquiries' ? (
          <AdminInquiriesTable
            heading="Inquiries"
            headingLevel="h1"
            items={inquiries}
            onItemsChange={setInquiries}
          />
        ) : (
          <div className="space-y-6">
            <div className="space-y-1.5 border-b border-line pb-5">
              <h1 className="text-2xl font-bold font-display tracking-[-0.025em] text-ink-1">
                {current.title}
              </h1>
              <p className="text-sm text-ink-2">{current.summary}</p>
            </div>

            <div className="rounded-2xl border border-line bg-surface-1 p-6 space-y-2">
              <h2 className="text-sm font-semibold text-ink-1">Active section: {current.title}</h2>
              <p className="text-sm text-ink-3">
                Select any item in the pinned 224px left navigation to inspect active background,
                bold text, left accent line, and aria-current=&quot;page&quot; synchronization.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
