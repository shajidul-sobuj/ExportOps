import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { computeCompanyAlerts, isoWeekKey, thresholdBucket } from '@/lib/alerts/compute';
import { buildDigestEmail } from '@/lib/email/resend';
import { GET as cronDailyGet } from '@/app/api/cron/daily/route';

describe('Alert computation buckets and dedupe keys (Section 10.1)', () => {
  it('maps days-left into exact 14/7/3/1/0 buckets', () => {
    expect(thresholdBucket(15)).toBeNull();
    expect(thresholdBucket(14)).toBe(14);
    expect(thresholdBucket(8)).toBe(14);
    expect(thresholdBucket(7)).toBe(7);
    expect(thresholdBucket(4)).toBe(7);
    expect(thresholdBucket(3)).toBe(3);
    expect(thresholdBucket(2)).toBe(3);
    expect(thresholdBucket(1)).toBe(1);
    expect(thresholdBucket(0)).toBe(0);
    expect(thresholdBucket(-3)).toBe(0);
  });

  it('computes all 6 alert kinds with exact dedupe keys and severities for injected today', () => {
    const today = new Date('2026-12-02T03:00:00Z'); // 09:00 Asia/Dhaka on 2026-12-02
    const alerts = computeCompanyAlerts({
      companyId: 'comp-1',
      now: today,
      lcs: [
        {
          id: 'lc-1',
          lc_number: 'LC-2026-0457',
          expiry_date: '2026-12-05', // 3 days -> bucket 3 (error)
          latest_shipment_date: '2026-12-09', // 7 days -> bucket 7 (warning)
          status: 'open',
        },
        {
          id: 'lc-far',
          lc_number: 'LC-FAR',
          expiry_date: '2027-02-01', // >14 days -> ignored
          latest_shipment_date: '2027-01-20',
          status: 'open',
        },
      ],
      bonds: [
        {
          id: 'bond-1',
          kind: 'ud',
          reference_no: 'UD-001',
          allowed_qty: 1000,
          remaining: 80, // 8% <= 10% -> bond_low:10 warning
          unit: 'KG',
          expiry_date: '2026-12-01', // overdue -> bucket 0 (error)
          status: 'open',
        },
        {
          id: 'bond-zero',
          kind: 'ud',
          reference_no: 'UD-002',
          allowed_qty: 500,
          remaining: 0, // <=0 -> bond_low:0 error
          unit: 'KG',
          expiry_date: '2027-03-01',
          status: 'open',
        },
      ],
      shipments: [
        {
          id: 'ship-1',
          reference: 'EXP-001',
          lc_id: 'lc-1',
          status: 'in_progress',
          planned_ship_date: '2026-12-06', // 4 days -> within 7 days
          missing_required_docs: ['Packing List'],
          open_error_count: 2,
        },
      ],
    });

    const byKey = new Map(alerts.map((a) => [a.dedupe_key, a]));
    expect(byKey.get('lc_expiry:lc-1:3')?.severity).toBe('error');
    expect(byKey.get('latest_shipment:ship-1:7')?.severity).toBe('warning');
    expect(byKey.get('bond_expiry:bond-1:0')?.severity).toBe('error');
    expect(byKey.get('bond_low:bond-1:10')?.severity).toBe('warning');
    expect(byKey.get('bond_low:bond-zero:0')?.severity).toBe('error');
    expect(byKey.get('doc_missing:ship-1:2026-12-06')?.severity).toBe('warning');
    expect(byKey.get(`errors_open:ship-1:${isoWeekKey(today)}`)?.severity).toBe('error');
  });

  it('builds HTML and plain-text digest email with exact Section 10.3 subject', () => {
    const mail = buildDigestEmail({
      companyName: 'Sample Garments Ltd',
      appUrl: 'https://exportops.bd',
      alerts: [
        {
          id: 'a1',
          severity: 'error',
          message: 'LC-2026-0457 expires in 3 day(s).',
          due_date: '2026-12-05',
          shipment_id: null,
          lc_id: 'lc-1',
          bond_entry_id: null,
        },
      ],
    });
    expect(mail.subject).toBe('ExportOps: 1 item(s) need attention (Sample Garments Ltd)');
    expect(mail.text).toContain('05 Dec 2026');
    expect(mail.html).toContain('https://exportops.bd/bonds/lc/lc-1');
  });
});

describe('GET /api/cron/daily auth', () => {
  const origEnv = { ...process.env };
  afterEach(() => {
    process.env = { ...origEnv };
    vi.restoreAllMocks();
  });

  it('rejects requests without matching Bearer CRON_SECRET', async () => {
    process.env.CRON_SECRET = 'super-cron-secret';
    const noAuth = await cronDailyGet(new NextRequest('http://localhost/api/cron/daily'));
    expect(noAuth.status).toBe(401);

    const wrongAuth = await cronDailyGet(
      new NextRequest('http://localhost/api/cron/daily', {
        headers: { authorization: 'Bearer wrong-secret' },
      })
    );
    expect(wrongAuth.status).toBe(401);
  });
});
