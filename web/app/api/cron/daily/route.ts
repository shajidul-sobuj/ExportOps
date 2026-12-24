import crypto from 'crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { computeCompanyAlerts } from '@/lib/alerts/compute';
import { reapStuckDocuments } from '@/lib/alerts/reaper';
import { buildWhatsAppDigestText, sendWhatsAppAlert } from '@/lib/alerts/whatsapp';
import { sendDigestEmail, type DigestAlertItem } from '@/lib/email/resend';
import { todayDhakaIso } from '@/lib/format';
import { apiError } from '@/lib/api/response';

function isAuthorizedCron(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const authHeader = request.headers.get('authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return false;
  const provided = authHeader.slice('Bearer '.length).trim();
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

type PresentationInput = NonNullable<Parameters<typeof computeCompanyAlerts>[0]['presentations']>;

/** Latest confirmed B/L per shipment, reduced to what the presentation deadline needs. */
function toPresentations(rows: unknown[]): PresentationInput {
  const result: PresentationInput = [];
  for (const raw of rows) {
    const row = raw as {
      id: string;
      reference: string;
      lcs: LcTerms | LcTerms[] | null;
      documents: {
        created_at: string;
        extractions: { reviewed_json: Record<string, unknown> | null; is_current: boolean }[];
      }[];
    };
    const lc = Array.isArray(row.lcs) ? row.lcs[0] : row.lcs;
    const bl = [...(row.documents ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    const fields = bl?.extractions?.find((e) => e.is_current)?.reviewed_json;
    const shippedOn = fields?.on_board_date || fields?.bl_date;
    if (!lc || typeof shippedOn !== 'string') continue;
    result.push({
      shipment_id: row.id,
      reference: row.reference,
      lc_id: lc.id,
      lc_number: lc.lc_number,
      shipped_on: shippedOn,
      presentation_days: lc.presentation_days,
      lc_expiry_date: lc.expiry_date,
    });
  }
  return result;
}

type LcTerms = { id: string; lc_number: string; presentation_days: number | null; expiry_date: string | null };

export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return apiError(401, 'unauthorized', 'Missing or invalid CRON_SECRET.');
  }

  const admin = createAdminClient();
  const now = new Date();
  const todayIso = todayDhakaIso(now);

  // 1. Mark expired LCs and bonds + reap stuck jobs (>10 min)
  const [{ data: expiredLcs }, { data: expiredBonds }, reapedDocs] = await Promise.all([
    admin
      .from('lcs')
      .update({ status: 'expired' })
      .eq('status', 'open')
      .lt('expiry_date', todayIso)
      .select('id'),
    admin
      .from('bond_entries')
      .update({ status: 'expired' })
      .eq('status', 'open')
      .lt('expiry_date', todayIso)
      .select('id'),
    reapStuckDocuments(admin, undefined, now),
  ]);

  const { data: companies } = await admin
    .from('companies')
    .select('id, name, preferred_locale, email_digest_enabled, whatsapp_alerts_enabled, whatsapp_phone');
  let alertsInserted = 0;
  let emailsSent = 0;
  let whatsappSent = 0;
  let companyFailures = 0;

  const threeDaysAgoIso = new Date(now.getTime() - 3 * 86_400_000).toISOString();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000';

  for (const company of companies ?? []) {
    const companyId = String(company.id);
    const companyName = String(company.name);
    const locale: 'en' | 'bn' = company.preferred_locale === 'bn' ? 'bn' : 'en';
    const emailEnabled = company.email_digest_enabled !== false;
    const waEnabled = company.whatsapp_alerts_enabled === true;
    const waPhone = (company.whatsapp_phone as string | null) ?? null;

    try {
      const [{ data: lcs }, { data: bondEntries }, { data: bondBalances }, { data: shipments }, { data: openErrs }, { data: withBl, error: blErr }] =
        await Promise.all([
          admin
            .from('lcs')
            .select('id, lc_number, expiry_date, latest_shipment_date, status')
            .eq('company_id', companyId)
            .eq('status', 'open'),
          admin
            .from('bond_entries')
            .select('id, kind, reference_no, allowed_qty, unit, expiry_date, status')
            .eq('company_id', companyId)
            .eq('status', 'open'),
          admin
            .from('bond_balances')
            .select('bond_entry_id, remaining')
            .eq('company_id', companyId),
          admin
            .from('shipments')
            .select('id, reference, lc_id, status, planned_ship_date, documents ( doc_type, status )')
            .eq('company_id', companyId)
            .not('status', 'in', '("shipped","closed")'),
          admin
            .from('discrepancies')
            .select('shipment_id')
            .eq('company_id', companyId)
            .eq('status', 'open')
            .eq('severity', 'error'),
          admin
            .from('shipments')
            .select(
              'id, reference, lcs!inner ( id, lc_number, presentation_days, expiry_date ), documents!inner ( doc_type, status, created_at, extractions ( reviewed_json, is_current ) )'
            )
            .eq('company_id', companyId)
            .neq('status', 'closed')
            .eq('documents.doc_type', 'bill_of_lading')
            .eq('documents.status', 'confirmed'),
        ]);
      if (blErr) console.error('[cron/daily] presentation deadlines not computed', { companyId, error: blErr });

      const errCountMap = new Map<string, number>();
      for (const e of openErrs ?? []) {
        const sid = String(e.shipment_id);
        errCountMap.set(sid, (errCountMap.get(sid) ?? 0) + 1);
      }

      const bondRemMap = new Map(
        (bondBalances ?? []).map((b) => [String(b.bond_entry_id), Number(b.remaining ?? 0)])
      );

      const computed = computeCompanyAlerts({
        companyId,
        lcs: (lcs ?? []).map((l) => ({
          id: String(l.id),
          lc_number: String(l.lc_number),
          expiry_date: (l.expiry_date as string | null) ?? null,
          latest_shipment_date: (l.latest_shipment_date as string | null) ?? null,
          status: String(l.status),
        })),
        bonds: (bondEntries ?? []).map((b) => ({
          id: String(b.id),
          kind: String(b.kind),
          reference_no: String(b.reference_no),
          allowed_qty: Number(b.allowed_qty ?? 0),
          remaining: bondRemMap.get(String(b.id)) ?? Number(b.allowed_qty ?? 0),
          unit: String(b.unit ?? 'KG'),
          expiry_date: (b.expiry_date as string | null) ?? null,
          status: String(b.status),
        })),
        shipments: (shipments ?? []).map((s) => {
          const docs = Array.isArray(s.documents) ? s.documents : [];
          const confirmed = new Set(
            docs
              .filter((d) => (d as { status?: string }).status === 'confirmed')
              .map((d) => String((d as { doc_type?: string }).doc_type))
          );
          const missing: string[] = [];
          if (!confirmed.has('invoice')) missing.push('Commercial Invoice');
          if (!confirmed.has('packing_list')) missing.push('Packing List');
          return {
            id: String(s.id),
            reference: String(s.reference),
            lc_id: (s.lc_id as string | null) ?? null,
            status: String(s.status),
            planned_ship_date: (s.planned_ship_date as string | null) ?? null,
            missing_required_docs: missing,
            open_error_count: errCountMap.get(String(s.id)) ?? 0,
          };
        }),
        presentations: toPresentations(withBl ?? []),
        now,
      });

      if (computed.length > 0) {
        const { data: inserted } = await admin
          .from('alerts')
          .upsert(computed, { onConflict: 'company_id,dedupe_key', ignoreDuplicates: true })
          .select('id');
        alertsInserted += inserted?.length ?? 0;
      }

      // 3. Send digest email for unsent alerts created in the last 3 days
      const { data: pendingAlerts } = await admin
        .from('alerts')
        .select('id, severity, message, due_date, shipment_id, lc_id, bond_entry_id')
        .eq('company_id', companyId)
        .is('email_sent_at', null)
        .gte('created_at', threeDaysAgoIso);

      if (!pendingAlerts || pendingAlerts.length === 0) continue;

      const { data: managers } = await admin
        .from('memberships')
        .select('user_id')
        .eq('company_id', companyId)
        .in('role', ['owner', 'admin']);

      const recipientEmails: string[] = [];
      for (const m of managers ?? []) {
        const { data: u } = await admin.auth.admin.getUserById(String(m.user_id));
        if (u?.user?.email) recipientEmails.push(u.user.email);
      }

      let dispatchedAny = false;

      if (emailEnabled && recipientEmails.length > 0) {
        const result = await sendDigestEmail({
          to: recipientEmails,
          companyName,
          alerts: pendingAlerts as DigestAlertItem[],
          locale,
        });
        if (result.sent) {
          emailsSent += 1;
          dispatchedAny = true;
        }
      }

      if (waEnabled && waPhone) {
        const waBody = buildWhatsAppDigestText({
          companyName,
          alerts: pendingAlerts as DigestAlertItem[],
          appUrl,
          locale,
        });
        const waRes = await sendWhatsAppAlert({ to: waPhone, body: waBody });
        if (waRes.sent) {
          whatsappSent += 1;
          dispatchedAny = true;
        }
      }

      if (dispatchedAny) {
        await admin
          .from('alerts')
          .update({ email_sent_at: now.toISOString() })
          .in(
            'id',
            pendingAlerts.map((a) => a.id)
          );
      }
    } catch {
      companyFailures += 1;
    }
  }

  // Housekeeping: drop rate-limit buckets idle for over a day (migration 0010). Never fatal.
  try {
    await admin.rpc('rate_limit_prune');
  } catch {
    // ignore
  }

  return NextResponse.json({
    ok: true,
    expired_lcs: expiredLcs?.length ?? 0,
    expired_bonds: expiredBonds?.length ?? 0,
    reaped_documents: reapedDocs,
    alerts_inserted: alertsInserted,
    emails_sent: emailsSent,
    whatsapp_sent: whatsappSent,
    company_failures: companyFailures,
  });
}
