import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import AdminOverviewDashboard, {
  buildSparklinePath,
  type CategoryBarItem,
  type OverviewKpiCard,
  type RecentOrderItem,
  type TrendPoint,
} from '@/components/admin/AdminOverviewDashboard';

const KPIS: readonly OverviewKpiCard[] = [
  {
    id: 'sales',
    label: 'Sales',
    value: '$48,260',
    direction: 'up',
    sentiment: 'good',
    changeText: 'Up 12% from last month',
    sparkline: [2800, 3100, 3900, 4280],
  },
  {
    id: 'orders',
    label: 'Orders',
    value: '342',
    direction: 'up',
    sentiment: 'good',
    changeText: 'Up 8% from last month',
    sparkline: [20, 24, 29, 31],
  },
  {
    id: 'aov',
    label: 'Average order value',
    value: '$141.11',
    direction: 'down',
    sentiment: 'bad',
    changeText: 'Down 3% from last month',
    sparkline: [149, 146, 143, 141],
  },
  {
    id: 'members',
    label: 'New members',
    value: '86',
    direction: 'up',
    sentiment: 'good',
    changeText: 'Up 15% from last month',
    sparkline: [4, 6, 8, 9],
  },
];

const TREND: readonly TrendPoint[] = [
  { label: 'Nov 1', value: 2840, formattedValue: '$2,840' },
  { label: 'Nov 7', value: 3940, formattedValue: '$3,940' },
  { label: 'Nov 13', value: 4280, formattedValue: '$4,280' },
];

const CATEGORIES: readonly CategoryBarItem[] = [
  { id: 'knitwear', label: 'Knitwear & Basics', value: 19780, formattedValue: '$19,780', sharePct: 41 },
  { id: 'denim', label: 'Denim & Woven', value: 13510, formattedValue: '$13,510', sharePct: 28 },
];

const ORDERS: readonly RecentOrderItem[] = Array.from({ length: 7 }, (_, i) => ({
  id: `ord-${i}`,
  reference: `ORD-100${i}`,
  customer: `Customer ${i}`,
  date: 'Nov 13',
  amount: `$${(i + 1) * 100}.00`,
  status: 'Paid',
  statusTone: 'good',
}));

describe('AdminOverviewDashboard', () => {
  it('computes normalized sparkline polyline coordinates safely', () => {
    const res = buildSparklinePath([10, 20, 30], 120, 32, 3);
    expect(res.polyline.split(' ')).toHaveLength(3);
    expect(res.lastX).toBe(117);
    expect(res.lastY).toBe(3);

    // Single value and flat series do not produce NaN
    const flat = buildSparklinePath([50, 50], 120, 32, 3);
    expect(flat.polyline).not.toContain('NaN');
  });

  it('renders heading, period, 4 KPI cards with good/bad colors & text, line chart, category bars, and caps recent orders at 5', () => {
    const html = renderToStaticMarkup(
      React.createElement(AdminOverviewDashboard, {
        heading: 'Dashboard',
        periodLabel: 'Nov 1 to Nov 13',
        kpis: KPIS,
        trendPoints: TREND,
        categories: CATEGORIES,
        recentOrders: ORDERS,
        viewAllLabel: 'View all orders',
        viewAllHref: '/admin?tab=billing',
      }),
    );

    expect(html).toContain('>Dashboard<');
    expect(html).toContain('Nov 1 to Nov 13');
    expect(html).toContain('Up 12% from last month');
    expect(html).toContain('Down 3% from last month');
    expect(html).toContain('data-kpi-change="good"');
    expect(html).toContain('data-kpi-change="bad"');
    expect(html).toContain('Sales trend');
    expect(html).toContain('Sales by category');
    expect(html).toContain('View all orders');

    // Caps recent orders table strictly at the 5 most recent rows
    expect(html).toContain('ORD-1000');
    expect(html).toContain('ORD-1004');
    expect(html).not.toContain('ORD-1005');
  });
});

describe('AdminOverviewDashboard recent order links', () => {
  it('links an order reference to its admin invoice page, never to company settings', () => {
    const html = renderToStaticMarkup(
      React.createElement(AdminOverviewDashboard, {
        periodLabel: 'Nov 1 to Nov 13',
        kpis: KPIS,
        trendPoints: TREND,
        categories: CATEGORIES,
        recentOrders: [{ ...ORDERS[0], href: `/admin/invoices/${ORDERS[0].id}` }],
        viewAllLabel: 'View all orders',
      }),
    );
    expect(html).toContain(`href="/admin/invoices/${ORDERS[0].id}"`);
    expect(html).not.toContain('/settings');
  });
});
