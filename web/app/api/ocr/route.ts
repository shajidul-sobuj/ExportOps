import { NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { hasDemoSessionCookie } from '@/lib/auth/demo';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { normalizeWorkerUrl } from '@/lib/worker/client';
import {
  detectBakeoffDocId,
  truthRecordToParsedDoc,
} from '@/lib/ocr/bakeoff-fixtures';
import { detectMimeFromMagicBytes } from '@/lib/documents/constants';
import { getPlanExpiredError, isPlanExpired } from '@/lib/plans';
import { apiError } from '@/lib/api/response';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
export const maxDuration = 60;
const ALLOWED_LANGS = new Set(['eng', 'ben', 'eng+ben', 'ben+eng']);
const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.activeCompany) {
    return NextResponse.json(
      { error: { code: 'unauthorized', message: 'Sign in to run OCR.' } },
      { status: 401 }
    );
  }

  const rateLimited = await enforceRateLimit(ctx.user.id, 'ocr', 20);
  if (rateLimited) return rateLimited;

  if (isPlanExpired(ctx.activeCompany)) {
    const expiredErr = getPlanExpiredError(ctx.activeCompany.plan);
    return apiError(403, expiredErr.code, expiredErr.message);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: { code: 'invalid_form', message: 'Expected multipart/form-data with file and lang.' } },
      { status: 400 }
    );
  }

  const file = formData.get('file');
  const rawLang = String(formData.get('lang') ?? 'eng+ben').trim().toLowerCase();

  if (!ALLOWED_LANGS.has(rawLang)) {
    return NextResponse.json(
      {
        error: {
          code: 'invalid_language',
          message: 'Language must be one of: eng+ben, ben, eng.',
        },
      },
      { status: 400 }
    );
  }

  if (!(file instanceof Blob) || file.size === 0) {
    return NextResponse.json(
      { error: { code: 'missing_file', message: 'Upload a PDF, JPEG, PNG, or WebP file.' } },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: { code: 'file_too_large', message: 'File exceeds the 10 MB OCR limit.' } },
      { status: 413 }
    );
  }

  const mime = file.type || '';
  if (mime && !ALLOWED_MIME.has(mime)) {
    return NextResponse.json(
      { error: { code: 'unsupported_type', message: `Unsupported file type: ${mime}` } },
      { status: 400 }
    );
  }

  // Trust the bytes, not the declared type (IMPLEMENTATION.md §7.2): reject anything that is not
  // really a PDF, JPEG, PNG or WebP before it reaches the worker.
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (!detectMimeFromMagicBytes(header)) {
    return NextResponse.json(
      { error: { code: 'unsupported_type', message: 'This file is not a valid PDF, JPEG, PNG or WebP.' } },
      { status: 400 }
    );
  }

  const workerUrl = normalizeWorkerUrl(process.env.WORKER_URL);
  const workerSecret = process.env.WORKER_SECRET?.trim();
  const filename = 'name' in file && typeof file.name === 'string' ? file.name : 'document';

  if (!workerUrl || !workerSecret) {
    if (await hasDemoSessionCookie()) {
      const matchedId = detectBakeoffDocId(filename);
      if (matchedId) {
        const fixture = truthRecordToParsedDoc(matchedId, filename);
        if (fixture) {
          return NextResponse.json({
            ok: true,
            engine: 'tesseract_demo_fixture',
            matched_doc_id: matchedId,
            detected_doc_type: fixture.docType,
            language: rawLang,
            page_count: 1,
            text: fixture.rawText,
            extracted: fixture.parsed,
            pages: [{ page: 1, word_count: fixture.rawText.split(/\s+/).length, width: 1200, height: 1600 }],
          });
        }
      }

      return NextResponse.json({
        ok: true,
        engine: 'tesseract_demo_preview',
        language: rawLang,
        page_count: 1,
        text:
          rawLang === 'ben'
            ? `ডেমো প্রিভিউ (${filename})\nরপ্তানিকারক: স্যাম্পল গার্মেন্টস লিমিটেড, ঢাকা, বাংলাদেশ\nক্রেতা: নর্থউইন্ড রিটেইল জিএমবিএইচ\nচালান নং: INV-2026/045\nএলসি নং: LC-2026-0457\nমোট পরিমাণ: ৬,০০০ পিস (২০০ কার্টন)`
            : `Demo OCR Preview (${filename})\nExporter: স্যাম্পল গার্মেন্টস লিমিটেড (Sample Garments Ltd), Dhaka, Bangladesh\nBuyer: Northwind Retail GmbH, Hamburg, Germany\nCommercial Invoice: INV-2026/045 | LC: LC-2026-0457\nPort of Loading: Chattogram (BDCGP) -> Port of Discharge: Hamburg (DEHAM)\nTotal Quantity: 6,000 PCS | Gross Weight: 1,840 KG | Amount: USD 52,000.00`,
        pages: [{ page: 1, word_count: 42, width: 1200, height: 1600 }],
      });
    }

    const missingVar = !workerUrl ? 'WORKER_URL' : 'WORKER_SECRET';
    return NextResponse.json(
      {
        error: {
          code: 'worker_not_configured',
          message: `Self-hosted Tesseract OCR worker is missing ${missingVar} on the server. Set both WORKER_URL and WORKER_SECRET in Vercel / web/.env.local.`,
        },
      },
      { status: 503 }
    );
  }

  const forward = new FormData();
  forward.append('file', file, filename);
  forward.append('lang', rawLang);

  try {
    const res = await fetch(`${workerUrl.replace(/\/+$/, '')}/v1/ocr`, {
      method: 'POST',
      headers: { 'X-Worker-Secret': workerSecret },
      body: forward,
      signal: AbortSignal.timeout(90_000),
    });

    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const errMessage =
        res.status === 401 || res.status === 403
          ? 'OCR worker rejected WORKER_SECRET (HTTP 401). Make sure WORKER_SECRET on Vercel matches the Azure worker secret.'
          : typeof json.detail === 'string'
            ? json.detail
            : `OCR worker error (HTTP ${res.status}).`;
      return NextResponse.json(
        {
          error: {
            code: res.status === 401 || res.status === 403 ? 'worker_auth_failed' : 'ocr_failed',
            message: errMessage,
          },
        },
        { status: res.status >= 400 && res.status < 600 ? res.status : 502 }
      );
    }

    return NextResponse.json(json);
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          code: 'worker_unreachable',
          message: err instanceof Error ? err.message : 'Could not reach OCR worker.',
        },
      },
      { status: 502 }
    );
  }
}
