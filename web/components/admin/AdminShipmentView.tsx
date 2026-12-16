import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Badge, type Tone } from '@/components/ui/badge';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { DOC_TYPE_LABELS } from '@/lib/documents/constants';
import { formatDhakaDate } from '@/lib/format';

export interface AdminShipmentDetail {
  id: string;
  reference: string;
  company_name: string;
  buyer_name: string | null;
  port_of_loading: string | null;
  port_of_discharge: string | null;
  planned_ship_date: string | null;
  status: string;
  notes: string | null;
  created_at: string;
}

export interface AdminShipmentDocument {
  id: string;
  doc_type: string;
  status: string;
  original_filename: string;
  created_at: string;
}

export interface AdminShipmentFinding {
  id: string;
  rule_id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  status: string;
}

const DOC_STATUS_TONE: Record<string, Tone> = {
  confirmed: 'ok',
  needs_review: 'warn',
  failed: 'err',
  queued: 'neutral',
  processing: 'info',
  uploaded: 'neutral',
};

const SEVERITY_TONE: Record<AdminShipmentFinding['severity'], Tone> = {
  error: 'err',
  warning: 'warn',
  info: 'info',
};

const humanize = (v: string) => v.replaceAll('_', ' ');

/**
 * Read-only Platform Admin view of one customer shipment (/admin/shipments/[id]).
 * Admins inspect here; edits stay with the customer's own workspace.
 */
export default function AdminShipmentView({
  shipment,
  documents,
  findings,
}: {
  shipment: AdminShipmentDetail;
  documents: AdminShipmentDocument[];
  findings: AdminShipmentFinding[];
}) {
  const openFindings = findings.filter((f) => f.status === 'open');

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <Link
        href="/admin?tab=operations"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink-1"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Admin Shipments</span>
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-mono text-2xl font-bold text-ink-1">{shipment.reference}</h1>
          <p className="text-sm text-ink-2">
            {shipment.company_name}
            {shipment.buyer_name && (
              <>
                {' · Buyer: '}
                <span className="font-bengali leading-relaxed">{shipment.buyer_name}</span>
              </>
            )}
          </p>
        </div>
        <Badge tone="neutral" className="capitalize">
          {humanize(shipment.status)}
        </Badge>
      </header>

      <Card>
        <CardBody className="grid grid-cols-1 gap-4 pt-5 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-ink-3">Route</p>
            <p className="font-medium text-ink-1">
              {shipment.port_of_loading || '—'} → {shipment.port_of_discharge || '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-3">Planned ship date</p>
            <p className="font-medium tabular-nums text-ink-1">
              {shipment.planned_ship_date ? formatDhakaDate(shipment.planned_ship_date) : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-3">Created</p>
            <p className="font-medium tabular-nums text-ink-1">{formatDhakaDate(shipment.created_at)}</p>
          </div>
          {shipment.notes && (
            <div className="sm:col-span-3">
              <p className="text-xs text-ink-3">Notes</p>
              <p className="text-ink-1">{shipment.notes}</p>
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={`Documents (${documents.length})`} />
        <CardBody>
          {documents.length === 0 ? (
            <p className="py-4 text-sm text-ink-3">No documents uploaded for this shipment yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {documents.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-ink-1">
                      {DOC_TYPE_LABELS[d.doc_type as keyof typeof DOC_TYPE_LABELS] ?? humanize(d.doc_type)}
                    </p>
                    <p className="truncate text-xs text-ink-3">{d.original_filename}</p>
                  </div>
                  <Badge tone={DOC_STATUS_TONE[d.status] ?? 'neutral'} className="capitalize">
                    {humanize(d.status)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={`Open findings (${openFindings.length})`} />
        <CardBody>
          {openFindings.length === 0 ? (
            <p className="py-4 text-sm text-ink-3">No open findings on this shipment.</p>
          ) : (
            <ul className="divide-y divide-line">
              {openFindings.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0 text-ink-1">
                    <span className="mr-2 font-mono text-xs text-ink-3">{f.rule_id}</span>
                    {f.title}
                  </span>
                  <Badge tone={SEVERITY_TONE[f.severity]} className="capitalize">
                    {f.severity}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
