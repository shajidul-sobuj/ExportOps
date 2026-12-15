import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { demoCookieOptions, DEMO_SESSION_COOKIE } from '@/lib/auth/demo';

export const DEMO_STATE_COOKIE = 'exportops_demo_state';

export interface DemoOverlayShipment {
  id: string;
  reference: string;
  buyer_name: string | null;
  po_numbers: string[];
  lc_id: string | null;
  status: string;
  port_of_loading: string | null;
  port_of_discharge: string | null;
  planned_ship_date: string | null;
  notes: string | null;
  manual_checklist: Record<string, boolean>;
  created_at: string;
}

export interface DemoOverlayDocument {
  id: string;
  shipment_id: string | null;
  doc_type: string;
  status: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export type DemoFindingStatus = 'open' | 'acknowledged' | 'resolved';

export interface DemoOverlayState {
  shipments: DemoOverlayShipment[];
  documents: DemoOverlayDocument[];
  /** Status of seeded findings that the user changed (id → status), so "Mark resolved" survives reloads. */
  findings?: Record<string, DemoFindingStatus>;
}

const MAX_COOKIE_CHARS = 3400;

export function encodeDemoOverlay(state: DemoOverlayState): string {
  const trimmed: DemoOverlayState = {
    shipments: state.shipments.slice(0, 8),
    documents: state.documents.slice(0, 16),
    ...(state.findings && Object.keys(state.findings).length > 0 ? { findings: state.findings } : {}),
  };

  let encoded = Buffer.from(JSON.stringify(trimmed), 'utf8').toString('base64url');
  while (encoded.length > MAX_COOKIE_CHARS && (trimmed.documents.length > 0 || trimmed.shipments.length > 1)) {
    if (trimmed.documents.length > 0) {
      trimmed.documents.pop();
    } else if (trimmed.shipments.length > 1) {
      trimmed.shipments.pop();
    }
    encoded = Buffer.from(JSON.stringify(trimmed), 'utf8').toString('base64url');
  }
  return encoded;
}

export function decodeDemoOverlay(raw: string | undefined): DemoOverlayState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Partial<DemoOverlayState>;
    const findings: Record<string, DemoFindingStatus> = {};
    if (parsed.findings && typeof parsed.findings === 'object') {
      for (const [id, status] of Object.entries(parsed.findings)) {
        if (status === 'open' || status === 'acknowledged' || status === 'resolved') findings[id] = status;
      }
    }
    return {
      shipments: Array.isArray(parsed.shipments) ? parsed.shipments : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      findings,
    };
  } catch {
    return null;
  }
}

export async function readDemoOverlayFromCookies(): Promise<DemoOverlayState | null> {
  try {
    const store = await cookies();
    const raw = store.get(DEMO_STATE_COOKIE)?.value;
    return decodeDemoOverlay(raw);
  } catch {
    return null;
  }
}

export async function attachDemoOverlayCookie(
  response: NextResponse,
  overlay: DemoOverlayState | null
): Promise<NextResponse> {
  if (!overlay) return response;
  try {
    const store = await cookies();
    if (store.get(DEMO_SESSION_COOKIE)?.value !== '1') {
      return response;
    }
    response.cookies.set(DEMO_STATE_COOKIE, encodeDemoOverlay(overlay), demoCookieOptions());
  } catch {
    // Non-request context (e.g. unit tests) — skip cookie attachment safely
  }
  return response;
}
