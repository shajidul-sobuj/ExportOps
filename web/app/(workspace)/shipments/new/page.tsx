'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertOctagon,
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  FileSpreadsheet,
  FileStack,
  FileText,
  Hash,
  Languages,
  LayoutDashboard,
  Loader2,
  PackagePlus,
  Plus,
  ScanText,
  StickyNote,
  Tag,
  UploadCloud,
  X,
} from 'lucide-react';
import Breadcrumbs from '@/components/domain/Breadcrumbs';
import { useToast } from '@/components/domain/ToastContext';
import { useLanguage } from '@/components/domain/LanguageContext';
import type { MessageKey } from '@/lib/i18n/translations';
import PortCombobox from '@/components/workspace/PortCombobox';
import ShipmentExcelSheet from '@/components/workspace/ShipmentExcelSheet';
import { buildMaritimeCorridor, getPortByLocode, resolveWorldPort } from '@/lib/ports';
import type { DocType } from '@/lib/documents/constants';
import {
  buildComplianceSheetRows,
  parseExportOcrText,
  type ParsedExportDocFields,
} from '@/lib/ocr/parse-export-doc';
import {
  inferDocTypeFromFilename,
  LINKED_SAMPLE_SETS,
  type LinkedSampleSet,
} from '@/lib/ocr/bakeoff-fixtures';
import type { SchedulerTaskRow } from '@/lib/ocr/excel-sheet';

type WizardStep = 1 | 2 | 3;
type OcrLang = 'eng+ben' | 'ben' | 'eng';

interface CreatedShipment {
  id: string;
  reference: string;
  buyer_name: string | null;
  po_numbers: string[];
  port_of_loading: string | null;
  port_of_discharge: string | null;
  planned_ship_date: string | null;
  notes: string | null;
}

const SCAN_DOC_SLOTS: Array<{ type: DocType; label: string; shortKey: MessageKey }> = [
  { type: 'invoice', label: 'Commercial Invoice', shortKey: 'wiz.slot_invoice' },
  { type: 'packing_list', label: 'Packing List', shortKey: 'wiz.slot_pl' },
  { type: 'letter_of_credit', label: 'Letter of Credit (L/C)', shortKey: 'wiz.slot_lc' },
  { type: 'bill_of_lading', label: 'Bill of Lading (B/L)', shortKey: 'wiz.slot_bl' },
  { type: 'utilization_declaration', label: 'Utilization Declaration (UD)', shortKey: 'wiz.slot_ud' },
];

function createTinySamplePng(name: string): File {
  const pngBytes = new Uint8Array([
    137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0,
    0, 0, 144, 119, 83, 222, 0, 0, 0, 12, 73, 68, 65, 84, 8, 215, 99, 248, 255, 255, 63, 0, 5, 254,
    2, 254, 167, 53, 129, 132, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
  ]);
  return new File([pngBytes], name, { type: 'image/png' });
}

function NewShipmentFormInner() {
  const searchParams = useSearchParams();
  const { notify } = useToast();
  const { t } = useLanguage();

  const [step, setStep] = useState<WizardStep>(1);

  // --- Step 1: Shipment Setup ---
  const [reference, setReference] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [poInput, setPoInput] = useState('');
  const [poNumbers, setPoNumbers] = useState<string[]>([]);
  const [portOfLoading, setPortOfLoading] = useState('Chattogram, Bangladesh');
  const [portOfDischarge, setPortOfDischarge] = useState('');
  const [plannedShipDate, setPlannedShipDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdShipment, setCreatedShipment] = useState<CreatedShipment | null>(null);

  // --- Step 2: Document Scanner & OCR ---
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedDocType, setSelectedDocType] = useState<DocType>('invoice');
  const [ocrLang, setOcrLang] = useState<OcrLang>('eng+ben');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [scannedDocs, setScannedDocs] = useState<Partial<Record<DocType, ParsedExportDocFields>>>({});
  const [lastScannedText, setLastScannedText] = useState<string | null>(null);

  // Support pre-filling route from /ports explorer (?pol=BDCGP&pod=DEHAM)
  useEffect(() => {
    const pol = searchParams.get('pol');
    const pod = searchParams.get('pod');
    if (pol) {
      const p = getPortByLocode(pol);
      setPortOfLoading(p ? `${p.city}, ${p.country}` : pol);
    }
    if (pod) {
      const p = getPortByLocode(pod);
      setPortOfDischarge(p ? `${p.city}, ${p.country}` : pod);
    }
  }, [searchParams]);

  const seaLanePreview = useMemo(() => {
    if (!portOfLoading.trim() || !portOfDischarge.trim()) return null;
    const origin = resolveWorldPort(portOfLoading, true);
    const dest = resolveWorldPort(portOfDischarge, false);
    if (origin.locode === dest.locode) return null;
    const corridor = buildMaritimeCorridor(origin, dest);
    return { origin, dest, corridor };
  }, [portOfLoading, portOfDischarge]);

  function addPoNumber() {
    const cleaned = poInput.trim();
    if (!cleaned || poNumbers.includes(cleaned)) {
      setPoInput('');
      return;
    }
    setPoNumbers((prev) => [...prev, cleaned]);
    setPoInput('');
  }

  async function handleCreateShipment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!reference.trim()) {
      setError(t('wiz.err_ref'));
      return;
    }

    const finalPos = poInput.trim()
      ? Array.from(new Set([...poNumbers, poInput.trim()]))
      : poNumbers;

    setSubmitting(true);
    try {
      const res = await fetch('/api/shipments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reference: reference.trim(),
          buyer_name: buyerName.trim() || null,
          po_numbers: finalPos,
          port_of_loading: portOfLoading.trim() || null,
          port_of_discharge: portOfDischarge.trim() || null,
          planned_ship_date: plannedShipDate || null,
          notes: notes.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        shipment?: CreatedShipment;
        error?: { message?: string };
      };
      if (!res.ok || !json.shipment) {
        setError(json.error?.message ?? t('wiz.err_create'));
        return;
      }

      setCreatedShipment(json.shipment);
      setStep(2);
      notify(
        t('wiz.created', { ref: json.shipment.reference }),
        'success'
      );
    } catch {
      setError(t('wiz.err_network'));
    } finally {
      setSubmitting(false);
    }
  }

  async function registerScannedDocOnShipment(
    shipment: CreatedShipment,
    docType: DocType,
    file: File,
    parsed: ParsedExportDocFields
  ) {
    try {
      // 1. Register uploaded doc record on the shipment so Control Tower tracks it immediately
      const upRes = await fetch('/api/documents/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shipment_id: shipment.id,
          doc_type: docType,
          filename: file.name,
          mime_type: file.type || 'image/png',
          size_bytes: Math.max(1, file.size),
        }),
      });

      if (upRes.ok) {
        const upJson = (await upRes.json()) as { document_id?: string; upload_url?: string };
        if (upJson.upload_url && !upJson.upload_url.startsWith('demo://')) {
          await fetch(upJson.upload_url, {
            method: 'PUT',
            headers: { 'Content-Type': file.type || 'application/octet-stream' },
            body: file,
          }).catch(() => {});
        }
        if (upJson.document_id) {
          await fetch(`/api/documents/${encodeURIComponent(upJson.document_id)}/process`, {
            method: 'POST',
          }).catch(() => {});
        }
      }

      // 2. Patch shipment metadata & checklist progress so Control Tower Scheduler updates live
      const labelMap: Record<DocType, string> = {
        invoice: 'Commercial Invoice',
        packing_list: 'Packing List',
        letter_of_credit: 'Letter of Credit',
        bill_of_lading: 'Bill of Lading',
        utilization_declaration: 'Utilization Declaration (UD)',
        other: 'Other Document',
      };

      const nextChecklist: Record<string, boolean> = {};
      for (const dt of Object.keys(scannedDocs) as DocType[]) {
        nextChecklist[labelMap[dt]] = true;
      }
      nextChecklist[labelMap[docType]] = true;

      const patchPayload: Record<string, unknown> = {
        manual_checklist: nextChecklist,
        status: 'in_progress',
      };
      if (!shipment.buyer_name && parsed.buyerName) {
        patchPayload.buyer_name = parsed.buyerName;
      }
      if (!shipment.port_of_discharge && parsed.portOfDischarge) {
        patchPayload.port_of_discharge = parsed.portOfDischarge;
      }
      if (shipment.po_numbers.length === 0 && parsed.poNumbers.length > 0) {
        patchPayload.po_numbers = parsed.poNumbers;
      }

      const patchRes = await fetch(`/api/shipments/${encodeURIComponent(shipment.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patchPayload),
      });
      if (patchRes.ok) {
        const pJson = (await patchRes.json()) as { shipment?: CreatedShipment };
        if (pJson.shipment) setCreatedShipment(pJson.shipment);
      }
    } catch {
      // Non-fatal: OCR sheet still works locally even if background sync had a transient error
    }
  }

  async function scanSingleFile(file: File, fallbackDocType: DocType, lang: OcrLang) {
    if (!createdShipment) return;
    const inferred = inferDocTypeFromFilename(file.name);
    const effectiveDocType = inferred ?? fallbackDocType;

    const form = new FormData();
    form.append('file', file, file.name);
    form.append('lang', lang);

    const res = await fetch('/api/ocr', { method: 'POST', body: form });
    const json = (await res.json()) as {
      ok?: boolean;
      text?: string;
      detected_doc_type?: DocType;
      extracted?: ParsedExportDocFields;
      error?: { message?: string };
    };

    if (!res.ok) {
      throw new Error(json.error?.message ?? t('wiz.ocr_failed', { name: file.name, status: res.status }));
    }
    if (!json.text?.trim()) {
      throw new Error(
        t('wiz.ocr_empty', { name: file.name })
      );
    }

    const finalDocType = json.detected_doc_type ?? effectiveDocType;
    const parsed = json.extracted
      ? { ...json.extracted, docType: finalDocType, filename: file.name, rawText: json.text }
      : parseExportOcrText(json.text, finalDocType, file.name);

    setScannedDocs((prev) => ({ ...prev, [finalDocType]: parsed }));
    setLastScannedText(json.text);
    setSelectedDocType(finalDocType);

    await registerScannedDocOnShipment(createdShipment, finalDocType, file, parsed);
    return { finalDocType, parsed };
  }

  async function scanFilesBatch(files: FileList | File[], fallbackDocType: DocType, lang: OcrLang) {
    const fileArr = Array.from(files);
    if (!createdShipment || fileArr.length === 0) return;
    setScanning(true);
    setScanError(null);
    let okCount = 0;
    try {
      for (const f of fileArr) {
        await scanSingleFile(f, fallbackDocType, lang);
        okCount += 1;
      }
      notify(
        okCount === 1
          ? t('wiz.scanned_single', { name: fileArr[0].name })
          : t('wiz.scanned_batch', { count: okCount }),
        'success'
      );
    } catch (err) {
      setScanError(err instanceof Error ? err.message : t('wiz.ocr_network'));
    } finally {
      setScanning(false);
    }
  }

  async function handleRunSampleSet(sampleSet: LinkedSampleSet) {
    if (!createdShipment) return;
    setScanning(true);
    setScanError(null);
    try {
      for (const doc of sampleSet.docs) {
        const resp = await fetch(doc.url);
        const blob = resp.ok ? await resp.blob() : createTinySamplePng(doc.filename);
        const file = new File([blob], doc.filename, { type: doc.mimeType });
        await scanSingleFile(file, doc.docType, ocrLang);
      }
      notify(
        t('wiz.sample_scanned', { title: sampleSet.title, ids: sampleSet.docs.map((d) => d.docId).join(' + ') }),
        'success'
      );
    } catch (err) {
      setScanError(err instanceof Error ? err.message : t('wiz.sample_failed'));
    } finally {
      setScanning(false);
    }
  }

  const sheetRows = useMemo(() => {
    const activeShipment = createdShipment ?? {
      reference: reference || 'NEW-SHIPMENT',
      buyer_name: buyerName || null,
      po_numbers: poNumbers,
      port_of_loading: portOfLoading || null,
      port_of_discharge: portOfDischarge || null,
      planned_ship_date: plannedShipDate || null,
    };
    return buildComplianceSheetRows({
      shipment: activeShipment,
      invoice: scannedDocs.invoice ?? null,
      packingList: scannedDocs.packing_list ?? null,
      lc: scannedDocs.letter_of_credit ?? null,
      blOrUd: scannedDocs.bill_of_lading ?? scannedDocs.utilization_declaration ?? null,
    });
  }, [createdShipment, reference, buyerName, poNumbers, portOfLoading, portOfDischarge, plannedShipDate, scannedDocs]);

  const schedulerTasks: SchedulerTaskRow[] = useMemo(() => {
    const shipDate = createdShipment?.planned_ship_date || plannedShipDate || t('wiz.set_ship_date');
    const mismatchCount = sheetRows.filter((r) => r.status === 'mismatch').length;
    return [
      {
        title: t('wiz.task_created', { ref: createdShipment?.reference || reference || t('wiz.draft') }),
        done: Boolean(createdShipment),
        dueLabel: t('wiz.task_done'),
      },
      {
        title: t('wiz.task_invoice'),
        done: Boolean(scannedDocs.invoice),
        dueLabel: scannedDocs.invoice ? t('wiz.task_ocr_checked') : t('wiz.task_required_first'),
      },
      {
        title: t('wiz.task_pl'),
        done: Boolean(scannedDocs.packing_list),
        dueLabel: scannedDocs.packing_list ? t('wiz.task_ocr_checked') : t('wiz.task_pending_scan'),
      },
      {
        title: t('wiz.task_lc'),
        done: Boolean(scannedDocs.letter_of_credit),
        dueLabel: scannedDocs.letter_of_credit ? t('wiz.task_verified') : t('wiz.task_link_lc'),
      },
      {
        title: t('wiz.task_bl'),
        done: Boolean(scannedDocs.bill_of_lading || scannedDocs.utilization_declaration),
        dueLabel: t('wiz.task_target', { date: shipDate }),
      },
      {
        title:
          mismatchCount > 0
            ? t('wiz.task_resolve', { count: mismatchCount })
            : t('wiz.task_zero'),
        done: Boolean(scannedDocs.invoice && scannedDocs.packing_list && mismatchCount === 0),
        dueLabel: shipDate,
      },
    ];
  }, [createdShipment, reference, plannedShipDate, scannedDocs, sheetRows, t]);

  const scannedCount = Object.keys(scannedDocs).length;
  const mismatchCount = sheetRows.filter((r) => r.status === 'mismatch').length;
  const matchCount = sheetRows.filter((r) => r.status === 'match').length;

  return (
    <div className="max-w-5xl space-y-6">
      <div className="print:hidden">
        <Breadcrumbs
          items={[
            { label: t('nav.shipments'), href: '/shipments' },
            { label: t('wiz.crumb_new') },
          ]}
        />
      </div>

      {/* Header + 3-Step Flow Indicator */}
      <div className="print:hidden flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-brand-soft/40 dark:bg-brand-soft/30 border border-brand/20 flex items-center justify-center text-brand shrink-0">
            {step === 1 ? (
              <PackagePlus className="w-5 h-5" aria-hidden="true" />
            ) : step === 2 ? (
              <ScanText className="w-5 h-5" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-ink-1">
              {step === 1
                ? t('wiz.crumb_new')
                : step === 2
                  ? t('wiz.title_upload', { ref: createdShipment?.reference ?? '' })
                  : t('wiz.title_check', { ref: createdShipment?.reference ?? '' })}
            </h1>
            <p className="mt-0.5 text-sm text-ink-3">
              {step === 1
                ? t('wiz.sub_1')
                : step === 2
                  ? t('wiz.sub_2')
                  : t('wiz.sub_3')}
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Stepper */}
      <div className="print:hidden grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {[
          { num: 1 as const, title: t('wiz.step1'), sub: t('wiz.step1_sub'), icon: PackagePlus },
          { num: 2 as const, title: t('wiz.step2'), sub: t('wiz.step2_sub'), icon: ScanText },
          { num: 3 as const, title: t('wiz.step3'), sub: t('wiz.step3_sub'), icon: FileSpreadsheet },
        ].map((item) => {
          const Icon = item.icon;
          const active = step === item.num;
          const completed =
            (item.num === 1 && Boolean(createdShipment)) ||
            (item.num === 2 && scannedCount > 0 && step === 3);
          const clickable = item.num === 1 || Boolean(createdShipment);
          return (
            <button
              key={item.num}
              type="button"
              disabled={!clickable}
              aria-current={active ? 'step' : undefined}
              onClick={() => clickable && setStep(item.num)}
              className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
                active
                  ? 'bg-brand text-brand-fg border-transparent shadow-sm'
                  : completed
                    ? 'bg-brand-soft/40 dark:bg-brand/12 border-brand/30 text-ink-1'
                    : 'bg-surface-1 border-line text-ink-3 disabled:opacity-55'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  active
                    ? 'bg-brand-fg/15'
                    : completed
                      ? 'bg-ok-solid/20 text-brand'
                      : 'bg-surface-2 text-ink-3'
                }`}
              >
                {completed && !active ? (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Icon className="w-4 h-4" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{item.title}</div>
                <div className={`text-[11px] truncate ${active ? 'opacity-90' : 'opacity-75'}`}>
                  {item.sub}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* STEP 1: NEW SHIPMENT FORM                                         */}
      {/* ================================================================= */}
      {step === 1 && (
        <div className="space-y-4">
          {/* Quick-fill Test Kit Presets */}
          <div className="rounded-2xl bg-surface-1 border border-line px-4 py-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-3 inline-flex items-center gap-1.5 mr-1">
              <FileStack className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
              {t('wiz.presets')}
            </span>
            {LINKED_SAMPLE_SETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setReference(preset.suggestedRef);
                  setBuyerName(preset.suggestedBuyer);
                  setPortOfLoading(preset.suggestedPol);
                  setPortOfDischarge(preset.suggestedPod);
                  setPlannedShipDate(preset.suggestedShipDate);
                }}
                className="text-xs px-2.5 py-1 rounded-full bg-surface-2 hover:bg-brand-soft/45 dark:hover:bg-brand/15 border border-line text-ink-2 hover:text-ink-1 font-medium font-bengali leading-relaxed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
              >
                {preset.title}
              </button>
            ))}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-err-solid/30 bg-err-solid/10 px-4 py-3 text-sm text-ink-1 flex items-center gap-2.5"
            >
              <AlertOctagon className="w-4 h-4 shrink-0 text-err" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form
            onSubmit={handleCreateShipment}
            className="rounded-2xl bg-surface-1 border border-line-strong p-6 space-y-6"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reference"
                  className="flex items-center gap-1.5 text-xs font-medium text-ink-2 mb-1.5"
                >
                  <Hash className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                  <span>
                    {t('wiz.reference')} <span className="text-err">*</span>
                  </span>
                </label>
                <input
                  id="reference"
                  type="text"
                  required
                  spellCheck={false}
                  autoComplete="off"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder={t('wiz.reference_ph')}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 font-mono placeholder:text-ink-3/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                />
              </div>

              <div>
                <label
                  htmlFor="buyerName"
                  className="flex items-center gap-1.5 text-xs font-medium text-ink-2 mb-1.5"
                >
                  <Building2 className="w-3.5 h-3.5 text-ink-3" aria-hidden="true" />
                  <span>{t('wiz.buyer')}</span>
                </label>
                <input
                  id="buyerName"
                  type="text"
                  autoComplete="organization"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder={t('wiz.buyer_ph')}
                  className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 font-bengali leading-relaxed placeholder:text-ink-3/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-line">
              <label
                htmlFor="poInput"
                className="flex items-center gap-1.5 text-xs font-medium text-ink-2 mb-1.5"
              >
                <Tag className="w-3.5 h-3.5 text-ink-3" aria-hidden="true" />
                <span>{t('wiz.po')}</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="poInput"
                  type="text"
                  spellCheck={false}
                  autoComplete="off"
                  value={poInput}
                  onChange={(e) => setPoInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addPoNumber();
                    }
                  }}
                  placeholder={t('wiz.po_ph')}
                  className="flex-1 rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 font-mono placeholder:text-ink-3/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                />
                <button
                  type="button"
                  onClick={addPoNumber}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 px-3.5 py-2 text-xs font-semibold text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                >
                  <Plus className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                  <span>{t('wiz.add')}</span>
                </button>
              </div>
              {poNumbers.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {poNumbers.map((po) => (
                    <span
                      key={po}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-soft/40 dark:bg-brand-soft/30 border border-brand/25 text-xs font-mono text-brand"
                    >
                      <Tag className="w-3 h-3" aria-hidden="true" />
                      <span>{po}</span>
                      <button
                        type="button"
                        aria-label={t('wiz.remove_po', { po })}
                        onClick={() => setPoNumbers((prev) => prev.filter((item) => item !== po))}
                        className="rounded hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-line">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <PortCombobox
                  id="portOfLoading"
                  label={t('wiz.pol')}
                  value={portOfLoading}
                  onChange={setPortOfLoading}
                  placeholder={t('wiz.pol_ph')}
                  isOrigin
                />

                <PortCombobox
                  id="portOfDischarge"
                  label={t('wiz.pod')}
                  value={portOfDischarge}
                  onChange={setPortOfDischarge}
                  placeholder={t('wiz.pod_ph')}
                />

                <div>
                  <label
                    htmlFor="plannedShipDate"
                    className="flex items-center gap-1.5 text-xs font-medium text-ink-2 mb-1.5"
                  >
                    <Calendar className="w-3.5 h-3.5 text-ink-3" aria-hidden="true" />
                    <span>{t('wiz.ship_date')}</span>
                  </label>
                  <input
                    id="plannedShipDate"
                    type="date"
                    value={plannedShipDate}
                    onChange={(e) => setPlannedShipDate(e.target.value)}
                    className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm tabular-nums text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                  />
                </div>
              </div>

              {seaLanePreview && (
                <div className="rounded-xl bg-brand-soft/40 dark:bg-brand-soft/30 border border-brand/20 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="inline-flex items-center gap-2 text-ink-1 font-medium">
                    <Compass className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                    <span className="font-mono font-bold">
                      {seaLanePreview.origin.locode} → {seaLanePreview.dest.locode}
                    </span>
                    <span className="text-ink-3" aria-hidden="true">·</span>
                    <span>{seaLanePreview.corridor.corridorName}</span>
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-brand font-semibold">
                    {new Intl.NumberFormat('en-US').format(seaLanePreview.corridor.seaDistanceNm)} nm ·{' '}
                    {seaLanePreview.dest.transitFromCgp}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-line">
              <label
                htmlFor="notes"
                className="flex items-center gap-1.5 text-xs font-medium text-ink-2 mb-1.5"
              >
                <StickyNote className="w-3.5 h-3.5 text-ink-3" aria-hidden="true" />
                <span>{t('wiz.notes')}</span>
              </label>
              <textarea
                id="notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('wiz.notes_ph')}
                className="w-full rounded-xl bg-surface-2 border border-line-strong px-3.5 py-2.5 text-sm text-ink-1 font-bengali leading-relaxed placeholder:text-ink-3/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
              <Link
                href="/shipments"
                className="rounded-xl border border-line-strong px-4 py-2.5 text-sm text-ink-2 hover:text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
              >
                {t('wiz.cancel')}
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-brand hover:bg-brand-hover disabled:opacity-50 text-brand-fg font-semibold text-sm px-5 py-2.5 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    <span>{t('wiz.creating')}</span>
                  </>
                ) : (
                  <>
                    <ScanText className="w-4 h-4" aria-hidden="true" />
                    <span>{t('wiz.create')}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 2: DOCUMENT SCANNER & OCR CHECK (EN + বাংলা)                 */}
      {/* ================================================================= */}
      {step === 2 && createdShipment && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Scanner Controls */}
          <div className="lg:col-span-7 rounded-2xl bg-surface-1 border border-line-strong p-5 sm:p-6 space-y-5">
            {/* Document Type Selector */}
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-ink-3">
                {t('wiz.choose_type')}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SCAN_DOC_SLOTS.map((slot) => {
                  const isScanned = Boolean(scannedDocs[slot.type]);
                  const active = selectedDocType === slot.type;
                  return (
                    <button
                      key={slot.type}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedDocType(slot.type)}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
                        active
                          ? 'bg-brand-soft/45 dark:bg-brand/15 border-brand text-brand'
                          : 'bg-surface-2/60 border-line hover:border-line-strong text-ink-2'
                      }`}
                    >
                      <span className="truncate">{t(slot.shortKey)}</span>
                      {isScanned ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-ok shrink-0" aria-hidden="true" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 text-ink-3/60 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* OCR Language Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-2">
                <Languages className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                {t('wiz.ocr_lang')}
              </span>
              <div className="inline-flex rounded-xl bg-surface-2 p-1 border border-line gap-1">
                {(
                  [
                    { id: 'eng+ben', label: 'EN + বাংলা' },
                    { id: 'ben', label: 'বাংলা' },
                    { id: 'eng', label: 'English' },
                  ] as const
                ).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    aria-pressed={ocrLang === l.id}
                    onClick={() => setOcrLang(l.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold font-bengali leading-relaxed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
                      ocrLang === l.id
                        ? 'bg-brand text-brand-fg'
                        : 'text-ink-2 hover:text-ink-1'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scanner Dropzone + Camera Button */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="application/pdf,image/png,image/jpeg,image/webp"
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                if (e.target.files?.length) {
                  void scanFilesBatch(e.target.files, selectedDocType, ocrLang);
                }
                e.target.value = '';
              }}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                if (e.target.files?.length) {
                  void scanFilesBatch(e.target.files, selectedDocType, ocrLang);
                }
                e.target.value = '';
              }}
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                if (e.dataTransfer.files?.length) {
                  void scanFilesBatch(e.dataTransfer.files, selectedDocType, ocrLang);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${
                dragActive
                  ? 'border-brand bg-brand-soft/25 dark:bg-brand/10'
                  : 'border-line-strong hover:border-brand/55 bg-surface-2/40'
              }`}
            >
              {scanning ? (
                <div className="space-y-2 py-2" role="status" aria-live="polite">
                  <Loader2 className="w-8 h-8 mx-auto text-brand animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  <div className="text-sm font-semibold text-ink-1">
                    {t('wiz.scanning', { lang: ocrLang })}
                  </div>
                  <div className="text-xs text-ink-3">
                    {t('wiz.extracting')}
                  </div>
                </div>
              ) : (
                <>
                  <UploadCloud className="w-8 h-8 mx-auto text-brand mb-2" aria-hidden="true" />
                  <div className="text-sm font-bold text-ink-1">
                    {t('wiz.drop')}
                  </div>
                  <div className="text-xs text-ink-3 mt-1">
                    {t('wiz.drop_hint')}
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={scanning}
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 text-xs font-semibold text-ink-1 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
              >
                <Camera className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                <span>{t('wiz.camera')}</span>
              </button>
            </div>

            {/* Built-In 20-Doc Dummy Test Kit (4 Linked Sets) */}
            <div className="space-y-2 pt-3 border-t border-line">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink-3 inline-flex items-center gap-1.5">
                  <FileStack className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                  {t('wiz.sample_sets')}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {LINKED_SAMPLE_SETS.map((set) => (
                  <button
                    key={set.id}
                    type="button"
                    disabled={scanning}
                    onClick={() => void handleRunSampleSet(set)}
                    className="p-3 rounded-xl border border-line hover:border-brand/45 bg-surface-2/60 hover:bg-brand-soft/25 dark:hover:bg-brand/10 text-left transition-colors disabled:opacity-50 space-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-ink-1 font-bengali leading-relaxed">{set.title}</span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                          set.badgeTone === 'err'
                            ? 'bg-err-solid/15 text-err'
                            : set.badgeTone === 'ok'
                              ? 'bg-ok-solid/15 text-ok'
                              : set.badgeTone === 'bn'
                                ? 'bg-brand-soft/40 dark:bg-brand-soft/30 text-brand'
                                : 'bg-info-solid/15 text-info'
                        }`}
                      >
                        {set.badge}
                      </span>
                    </div>
                    <div className="text-[11px] text-ink-3 font-bengali leading-relaxed">
                      {set.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {scanError && (
              <div
                role="alert"
                className="rounded-xl border border-err-solid/40 bg-err-solid/10 px-4 py-3 text-xs text-ink-1 flex items-center gap-2"
              >
                <AlertOctagon className="w-4 h-4 text-err shrink-0" aria-hidden="true" />
                <span>{scanError}</span>
              </div>
            )}

            {lastScannedText && (
              <div className="space-y-1.5 pt-2 border-t border-line">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
                  {t('wiz.raw_ocr')}
                </div>
                <pre className="rounded-xl bg-surface-2 border border-line p-3 text-xs text-ink-2 font-bengali whitespace-pre-wrap max-h-36 overflow-y-auto leading-relaxed">
                  {lastScannedText}
                </pre>
              </div>
            )}
          </div>

          {/* Right: Live OCR Check & Scheduler Preview */}
          <div className="lg:col-span-5 rounded-2xl bg-surface-1 border border-line-strong p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-line">
              <div>
                <h2 className="text-sm font-bold text-ink-1">{t('wiz.live_check')}</h2>
                <p className="text-xs text-ink-3 tabular-nums">
                  {t('wiz.types_scanned', { count: scannedCount })}
                </p>
              </div>
              <span className="text-xs font-mono font-bold tabular-nums px-2.5 py-1 rounded-full bg-brand-soft/60 dark:bg-brand/15 text-brand">
                {Math.round((schedulerTasks.filter((t) => t.done).length / schedulerTasks.length) * 100)}%
              </span>
            </div>

            {/* Quick Check Counters */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-surface-2 p-2.5 border border-line">
                <div className="text-lg font-bold font-mono tabular-nums text-brand">
                  {scannedCount}
                </div>
                <div className="text-[10px] text-ink-3 uppercase font-semibold">{t('wiz.scanned')}</div>
              </div>
              <div className="rounded-xl bg-surface-2 p-2.5 border border-line">
                <div className="text-lg font-bold font-mono tabular-nums text-brand">{matchCount}</div>
                <div className="text-[10px] text-ink-3 uppercase font-semibold">{t('wiz.matched')}</div>
              </div>
              <div className="rounded-xl bg-surface-2 p-2.5 border border-line">
                <div
                  className={`text-lg font-bold font-mono tabular-nums ${
                    mismatchCount > 0 ? 'text-err' : 'text-ink-2'
                  }`}
                >
                  {mismatchCount}
                </div>
                <div className="text-[10px] text-ink-3 uppercase font-semibold">{t('wiz.mismatches')}</div>
              </div>
            </div>

            {/* Completed vs Remaining Checklist */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
                {t('wiz.done_vs_remaining')}
              </div>
              {schedulerTasks.map((task) => (
                <div
                  key={task.title}
                  className={`flex items-start justify-between gap-2 px-3 py-2 rounded-xl text-xs border ${
                    task.done
                      ? 'bg-ok-solid/10 border-ok-solid/25 text-ink-1'
                      : 'bg-surface-2/60 border-line text-ink-2'
                  }`}
                >
                  <span className="inline-flex items-start gap-2">
                    {task.done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-ok shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-warn shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <span>{task.title}</span>
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-sm transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
              >
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                <span>{t('wiz.build_sheet')}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <Link
                href="/dashboard"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 text-xs font-semibold text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                <span>{t('wiz.open_dashboard')}</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 3: EXCEL-STYLE SHEET, PRINT & CONTROL TOWER                  */}
      {/* ================================================================= */}
      {step === 3 && createdShipment && (
        <div className="space-y-5">
          <ShipmentExcelSheet
            shipmentRef={createdShipment.reference}
            buyerName={createdShipment.buyer_name}
            plannedShipDate={createdShipment.planned_ship_date}
            initialRows={sheetRows}
            tasks={schedulerTasks}
          />

          <div className="print:hidden flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 text-sm font-medium text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{t('wiz.scan_more')}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href={`/shipments/${createdShipment.id}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 text-sm font-semibold text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
              >
                <FileText className="w-4 h-4 text-brand" aria-hidden="true" />
                <span>{t('wiz.open_workspace')}</span>
              </Link>
              <Link
                href={createdShipment ? `/shipments/${createdShipment.id}` : '/shipments'}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg text-sm font-semibold transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
              >
                <span>{t('wiz.open_shipment')}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function NewShipmentPage() {
  const { t } = useLanguage();
  return (
    <Suspense fallback={<div className="text-sm text-ink-3 p-6">{t('wiz.loading')}</div>}>
      <NewShipmentFormInner />
    </Suspense>
  );
}
