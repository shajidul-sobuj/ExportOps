export interface ValidateShipmentResult {
  ok: boolean;
  errors: number;
  warnings: number;
  infos: number;
  shipment_status?: string;
}

export interface WorkerTriggerResult {
  ok: boolean;
  status?: number;
}

export async function triggerWorkerExtract(
  documentId: string,
  companyId: string
): Promise<WorkerTriggerResult> {
  const workerUrl = process.env.WORKER_URL?.trim();
  const workerSecret = process.env.WORKER_SECRET?.trim();
  if (!workerUrl || !workerSecret) {
    return { ok: false };
  }

  try {
    const res = await fetch(`${workerUrl.replace(/\/+$/, '')}/v1/extract`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Worker-Secret': workerSecret,
      },
      body: JSON.stringify({
        document_id: documentId,
        company_id: companyId,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false };
  }
}

export async function triggerWorkerValidateShipment(
  shipmentId: string,
  companyId: string
): Promise<ValidateShipmentResult | null> {
  const workerUrl = process.env.WORKER_URL?.trim();
  const workerSecret = process.env.WORKER_SECRET?.trim();
  if (!workerUrl || !workerSecret) return null;

  try {
    const res = await fetch(`${workerUrl.replace(/\/+$/, '')}/v1/validate-shipment`, {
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
