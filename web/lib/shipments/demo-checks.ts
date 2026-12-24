import type { createClient } from '@/lib/supabase/server';
import { todayDhakaIso } from '@/lib/format';
import { requirementRows } from '@/lib/shipments/required-docs';
import { lcVerdict, type GateResult, type GateStage } from '@/lib/shipments/verdict';
import type { ValidateShipmentResult } from '@/lib/worker/client';

type DemoClient = Awaited<ReturnType<typeof createClient>>;
type Row = Record<string, unknown>;

/**
 * Demo mode has no worker, so this does what the worker does after the rules have run: bring the
 * checklist in line with the LC, judge both gates and set the shipment status.
 */
export async function runDemoChecks(
  db: DemoClient,
  companyId: string,
  shipmentId: string
): Promise<(ValidateShipmentResult & { ship_gate: GateResult; bank_gate: GateResult }) | null> {
  const load = async (table: string) => {
    const { data } = await db.from(table).select('*').eq('company_id', companyId).eq('shipment_id', shipmentId).order('created_at', { ascending: false });
    return (data ?? []) as Row[];
  };
  const { data: shipment } = await db.from('shipments').select('*').eq('company_id', companyId).eq('id', shipmentId).maybeSingle();
  if (!shipment) return null;
  const { data: lc } = shipment.lc_id
    ? await db.from('lcs').select('*').eq('company_id', companyId).eq('id', shipment.lc_id).maybeSingle()
    : { data: null };

  const confirmed = (await load('documents')).filter((d) => d.status === 'confirmed');
  const latest = (type: string) => confirmed.find((d) => d.doc_type === type);
  const docs: Record<string, Row> = {};
  for (const type of ['invoice', 'packing_list', 'bill_of_lading']) {
    const doc = latest(type);
    if (!doc) continue;
    const { data: ext } = await db.from('extractions').select('*').eq('document_id', doc.id).eq('is_current', true).maybeSingle();
    if (ext?.reviewed_json) docs[type] = ext.reviewed_json as Row;
  }

  const wanted = requirementRows(lc as Row | null);
  let stored = await load('shipment_requirements');
  for (const row of stored) {
    if (row.source === 'lc' && !wanted.some((w) => w.kind === row.kind && w.label === row.label)) {
      await db.from('shipment_requirements').delete().eq('id', row.id);
    }
  }
  for (const [i, w] of wanted.entries()) {
    if (!stored.some((r) => r.kind === w.kind && r.label === w.label)) {
      await db.from('shipment_requirements').insert({
        ...w,
        company_id: companyId,
        shipment_id: shipmentId,
        source: 'lc',
        document_id: null,
        done_at: null,
        waived_reason: null,
        // Keep the LC's own order when listed oldest first.
        created_at: new Date(Date.now() + i).toISOString(),
      });
    }
  }
  stored = await load('shipment_requirements');
  for (const row of stored) {
    if (row.kind !== 'document') continue;
    const documentId = row.doc_type
      ? (latest(String(row.doc_type))?.id ?? null)
      : confirmed.some((d) => d.id === row.document_id)
        ? row.document_id
        : null;
    const patch = { document_id: documentId, done_at: documentId ? (row.done_at ?? new Date().toISOString()) : null };
    await db.from('shipment_requirements').update(patch).eq('id', row.id);
    Object.assign(row, patch);
  }

  const findings = await load('discrepancies');
  const input = {
    lc: lc as Row | null,
    docs,
    requirements: stored.map((r) => ({
      label: String(r.label),
      kind: String(r.kind),
      stage: String(r.stage),
      done: Boolean(r.done_at),
      waived_reason: (r.waived_reason as string | null) ?? null,
    })),
    findings: findings.map((f) => ({
      title: String(f.title),
      severity: String(f.severity),
      status: String(f.status),
      reason: (f.ack_reason as string | null) ?? null,
    })),
  };
  const results = {} as Record<GateStage, GateResult>;
  for (const stage of ['ship', 'bank'] as const) {
    const verdict = lcVerdict(stage, input, todayDhakaIso());
    results[stage] = verdict.result;
    await db.from('lc_verdicts').delete().eq('shipment_id', shipmentId).eq('stage', stage);
    await db.from('lc_verdicts').insert({ company_id: companyId, shipment_id: shipmentId, stage, ...verdict, inputs_hash: 'demo' });
  }

  const current = String(shipment.status);
  let status = current;
  if (current !== 'shipped' && current !== 'closed') {
    status = confirmed.length === 0 ? 'draft' : results.ship === 'pass' ? 'ready_to_ship' : 'in_progress';
    if (status !== current) await db.from('shipments').update({ status }).eq('company_id', companyId).eq('id', shipmentId);
  }
  const open = (severity: string) => findings.filter((f) => f.status === 'open' && f.severity === severity).length;
  return {
    ok: true,
    errors: open('error'),
    warnings: open('warning'),
    infos: open('info'),
    shipment_status: status,
    ship_gate: results.ship,
    bank_gate: results.bank,
  };
}
