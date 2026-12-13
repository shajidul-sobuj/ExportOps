export interface ValidateShipmentResult {
  ok: boolean;
  errors: number;
  warnings: number;
  infos: number;
  shipment_status?: string;
}

export type WorkerFailureReason =
  | 'missing_worker_url'
  | 'missing_worker_secret'
  | 'secret_mismatch'
  | 'http_error'
  | 'network_error';

export interface WorkerTriggerResult {
  ok: boolean;
  status?: number;
  reason?: WorkerFailureReason;
}

export function describeWorkerFailure(result: WorkerTriggerResult): string {
  switch (result.reason) {
    case 'missing_worker_url':
      return 'WORKER_URL is not configured on the web server.';
    case 'missing_worker_secret':
      return 'WORKER_SECRET is not configured on the web server (Vercel env).';
    case 'secret_mismatch':
      return 'OCR worker rejected WORKER_SECRET (HTTP 401 — check Vercel vs Azure secret).';
    case 'http_error':
      return result.status
        ? `OCR worker returned HTTP ${result.status}.`
        : 'OCR worker returned an error.';
    default:
      return 'OCR worker is unreachable (timeout or network error). Please retry.';
  }
}

/**
 * Normalizes WORKER_URL so bare hostnames (e.g. `exportops-worker.xxxx.azurecontainerapps.io`)
 * automatically get `https://` prepended and trailing slashes stripped.
 */
export function normalizeWorkerUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return withScheme.replace(/\/+$/, '');
}

export async function triggerWorkerExtract(
  documentId: string,
  companyId: string
): Promise<WorkerTriggerResult> {
  const workerUrl = normalizeWorkerUrl(process.env.WORKER_URL);
  const workerSecret = process.env.WORKER_SECRET?.trim();
  if (!workerUrl) {
    return { ok: false, reason: 'missing_worker_url' };
  }
  if (!workerSecret) {
    return { ok: false, reason: 'missing_worker_secret' };
  }

  try {
    const res = await fetch(`${workerUrl}/v1/process`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Worker-Secret': workerSecret,
      },
      body: JSON.stringify({
        document_id: documentId,
        company_id: companyId,
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (res.status === 401 || res.status === 403) {
      return { ok: false, status: res.status, reason: 'secret_mismatch' };
    }
    if (!res.ok) {
      return { ok: false, status: res.status, reason: 'http_error' };
    }
    return { ok: true, status: res.status };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function triggerWorkerValidateShipment(
  shipmentId: string,
  companyId: string
): Promise<ValidateShipmentResult | null> {
  const workerUrl = normalizeWorkerUrl(process.env.WORKER_URL);
  const workerSecret = process.env.WORKER_SECRET?.trim();
  if (!workerUrl || !workerSecret) return null;

  try {
    const res = await fetch(`${workerUrl}/v1/validate-shipment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Worker-Secret': workerSecret,
      },
      body: JSON.stringify({
        shipment_id: shipmentId,
        company_id: companyId,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      errors?: number;
      warnings?: number;
      infos?: number;
      shipment_status?: string;
    };
    return {
      ok: true,
      errors: Number(data.errors ?? 0),
      warnings: Number(data.warnings ?? 0),
      infos: Number(data.infos ?? 0),
      shipment_status: data.shipment_status,
    };
  } catch {
    return null;
  }
}
