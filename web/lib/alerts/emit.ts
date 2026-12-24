import crypto from 'crypto';
import { createClient } from '@/lib/supabase/server';
import { createWriteClient } from '@/lib/supabase/write';

export type LiveAlertKind =
  | 'shipment_created'
  | 'shipment_updated'
  | 'document_ready'
  | 'document_confirmed'
  | 'document_failed'
  | 'discrepancy_found'
  | 'billing_update'
  | 'plan_updated'
  | 'team_update'
  | 'lc_expiry'
  | 'latest_shipment'
  | 'presentation_due'
  | 'bank_silent'
  | 'payment_overdue'
  | 'ship_gate_pass'
  | 'bank_gate_pass'
  | 'bond_expiry'
  | 'bond_low'
  | 'doc_missing'
  | 'errors_open';

export interface EmitNotificationInput {
  companyId: string;
  kind: LiveAlertKind;
  severity?: 'error' | 'warning' | 'info';
  message: string;
  shipmentId?: string | null;
  documentId?: string | null;
  lcId?: string | null;
  bondEntryId?: string | null;
  dueDate?: string | null;
  dedupeKey?: string;
  /** Optional Supabase client (e.g. createAdminClient() inside Super Admin routes) */
  client?: {
    from: (table: string) => unknown;
  };
}

/**
 * Inserts a real-time workspace notification into `public.alerts`.
 * Because `public.alerts` is in the `supabase_realtime` publication, all online
 * workspace members receive the row immediately over WebSocket.
 *
 * Designed as best-effort so callers and unit tests with minimal mocks never fail.
 */
export async function emitWorkspaceNotification(
  input: EmitNotificationInput
): Promise<boolean> {
  try {
    const db = (input.client ?? (await createWriteClient(await createClient()))) as {
      from?: (table: string) => {
        insert?: (row: Record<string, unknown>) => Promise<{ error?: unknown }> | unknown;
      };
    };

    const tableHandle = db?.from?.('alerts');
    if (!tableHandle || typeof tableHandle.insert !== 'function') {
      return false;
    }

    const dedupeKey =
      input.dedupeKey ??
      `rt:${input.kind}:${Date.now()}:${crypto.randomBytes(4).toString('hex')}`;

    const res = await tableHandle.insert({
      company_id: input.companyId,
      kind: input.kind,
      severity: input.severity ?? 'info',
      shipment_id: input.shipmentId ?? null,
      ...(input.documentId ? { document_id: input.documentId } : {}),
      lc_id: input.lcId ?? null,
      bond_entry_id: input.bondEntryId ?? null,
      due_date: input.dueDate ?? null,
      message: input.message,
      dedupe_key: dedupeKey,
    });

    if (res && typeof res === 'object' && 'error' in res && res.error) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
