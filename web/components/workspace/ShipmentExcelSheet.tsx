'use client';
import { useLanguage } from '@/components/domain/LanguageContext';

import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Info,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { useToast } from '@/components/domain/ToastContext';
import {
  evaluateSheetRow,
  type ComplianceSheetRow,
} from '@/lib/ocr/parse-export-doc';
import {
  buildExcelWorkbookXml,
  buildSheetCsv,
  type SchedulerTaskRow,
} from '@/lib/ocr/excel-sheet';
import { formatDhakaDateTime } from '@/lib/format';

export interface ShipmentExcelSheetProps {
  shipmentRef: string;
  buyerName: string | null;
  plannedShipDate: string | null;
  initialRows: ComplianceSheetRow[];
  tasks?: SchedulerTaskRow[];
  onRowsChange?: (rows: ComplianceSheetRow[]) => void;
}

type EditableCol = 'invoice' | 'packingList' | 'lc' | 'blOrUd';

export default function ShipmentExcelSheet({
  shipmentRef,
  buyerName,
  plannedShipDate,
  initialRows,
  tasks = [],
  onRowsChange,
}: ShipmentExcelSheetProps) {
  const { notify } = useToast();
  const { t, tn } = useLanguage();
  const [rows, setRows] = useState<ComplianceSheetRow[]>(initialRows);

  // Sync if parent supplies fresh OCR-scanned rows
  React.useEffect(() => {
    setRows(initialRows);
  }, [initialRows]);

  const counts = useMemo(() => {
    let match = 0;
    let mismatch = 0;
    let missing = 0;
    for (const r of rows) {
      if (r.status === 'match') match += 1;
      else if (r.status === 'mismatch') mismatch += 1;
      else if (r.status === 'missing') missing += 1;
    }
    return { match, mismatch, missing };
  }, [rows]);

  function handleCellChange(rowIndex: number, col: EditableCol, value: string) {
    setRows((prev) => {
      const next = prev.map((row, idx) => {
        if (idx !== rowIndex) return row;
        return evaluateSheetRow({
          key: row.key,
          label: row.label,
          labelBn: row.labelBn,
          invoice: col === 'invoice' ? value : row.invoice,
          packingList: col === 'packingList' ? value : row.packingList,
          lc: col === 'lc' ? value : row.lc,
          blOrUd: col === 'blOrUd' ? value : row.blOrUd,
        });
      });
      onRowsChange?.(next);
      return next;
    });
  }

  function handleReset() {
    setRows(initialRows);
    onRowsChange?.(initialRows);
    notify(t('sheet.reset_done'), 'info');
  }

  function handleDownloadExcel() {
    const xml = buildExcelWorkbookXml({
      shipmentRef,
      buyerName,
      generatedAt: formatDhakaDateTime(new Date().toISOString()),
      rows,
      tasks,
    });
    const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${shipmentRef.replace(/[^a-zA-Z0-9_-]/g, '_')}_OCR_Compliance_Sheet.xls`;
    a.click();
    URL.revokeObjectURL(url);
    notify(t('sheet.xls_done'), 'success');
  }

  function handleDownloadCsv() {
    const csv = buildSheetCsv(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${shipmentRef.replace(/[^a-zA-Z0-9_-]/g, '_')}_OCR_Compliance_Sheet.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(t('sheet.csv_done'), 'success');
  }

  function handlePrint() {
    window.print();
  }

  const completedTasks = tasks.filter((t) => t.done);
  const remainingTasks = tasks.filter((t) => !t.done);

  return (
    <div className="space-y-4">
      {/* Excel Toolbar */}
      <div className="rounded-2xl bg-surface-1 border border-line-strong p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand text-brand-fg flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-ink-1">
                {t('sheet.title')}{' '}
                <span className="font-mono text-brand">{shipmentRef}</span>
              </h2>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-ok-solid/15 text-ok font-semibold">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                {t('sheet.matched', { count: counts.match })}
              </span>
              {counts.mismatch > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-err-solid/15 text-err font-semibold">
                  <AlertOctagon className="w-3 h-3" aria-hidden="true" />
                  {tn('sheet.mismatch', counts.mismatch)}
                </span>
              )}
              {counts.missing > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warn-solid/18 text-warn font-semibold">
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  {t('sheet.pending', { count: counts.missing })}
                </span>
              )}
              <span className="text-ink-3 hidden sm:inline">{t('sheet.click_to_edit')}</span>
            </div>
          </div>
        </div>

        <div className="print:hidden flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 text-xs font-semibold text-ink-2 hover:text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('sheet.reset')}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 text-xs font-semibold text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
          >
            <Download className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg text-xs font-semibold transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('sheet.download_xls')}</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-brand/30 bg-brand-soft/40 dark:bg-brand/12 hover:bg-brand-soft/65 dark:hover:bg-brand/20 text-brand text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('sheet.print')}</span>
          </button>
        </div>
      </div>

      {/* Print-only Header */}
      <div className="hidden print:block border-b-2 border-[#165144] pb-3 mb-3">
        <div className="text-lg font-bold text-[#165144]">
          ExportOps — Pre-Shipment OCR Compliance Sheet
        </div>
        <div className="text-xs text-ink-2 mt-1 tabular-nums">
          Shipment: {shipmentRef} · Buyer: {buyerName || 'Not set'} · Planned Ship Date:{' '}
          {plannedShipDate || 'TBD'}
        </div>
      </div>

      {/* Excel-Style Spreadsheet Grid (sticky field column on 390px horizontal scroll) */}
      <div className="rounded-2xl bg-surface-1 border border-line-strong overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs tabular-nums min-w-[880px]">
            <thead>
              {/* Excel Column Letters Row */}
              <tr className="bg-surface-2/90 border-b border-line text-[10px] font-mono text-ink-3 text-center">
                <th scope="col" className="w-9 py-1 border-r border-line">#</th>
                <th scope="col" className="sticky left-0 z-10 bg-surface-2 py-1 border-r border-line">A</th>
                <th scope="col" className="py-1 border-r border-line">B</th>
                <th scope="col" className="py-1 border-r border-line">C</th>
                <th scope="col" className="py-1 border-r border-line">D</th>
                <th scope="col" className="py-1 border-r border-line">E</th>
                <th scope="col" className="py-1">F</th>
              </tr>
              {/* Column Titles */}
              <tr className="bg-brand text-brand-fg text-left">
                <th scope="col" className="w-9 py-2.5 px-2 text-center font-mono text-[11px] border-r border-brand-fg/20">
                  {t('sheet.col_row')}
                </th>
                <th scope="col" className="sticky left-0 z-10 bg-brand py-2.5 px-3 font-semibold border-r border-brand-fg/20 w-[190px]">
                  {t('sheet.col_field')}
                </th>
                <th scope="col" className="py-2.5 px-3 font-semibold border-r border-brand-fg/20">
                  {t('sheet.col_invoice')}
                </th>
                <th scope="col" className="py-2.5 px-3 font-semibold border-r border-brand-fg/20">
                  {t('sheet.col_packing')}
                </th>
                <th scope="col" className="py-2.5 px-3 font-semibold border-r border-brand-fg/20">
                  {t('sheet.col_lc')}
                </th>
                <th scope="col" className="py-2.5 px-3 font-semibold border-r border-brand-fg/20">
                  {t('sheet.col_bl_ud')}
                </th>
                <th scope="col" className="py-2.5 px-3 font-semibold w-[165px]">
                  {t('sheet.col_check')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row, idx) => (
                <tr
                  key={row.key}
                  className={`transition-colors ${
                    row.status === 'mismatch'
                      ? 'bg-err-solid/[0.06]'
                      : idx % 2 === 1
                        ? 'bg-surface-2/35'
                        : 'bg-surface-1'
                  }`}
                >
                  <td className="py-2 px-2 text-center font-mono text-[11px] text-ink-3 bg-surface-2/60 border-r border-line select-none">
                    {idx + 1}
                  </td>
                  <td className="sticky left-0 z-10 bg-surface-1 py-2 px-3 border-r border-line">
                    <div className="font-semibold text-ink-1 leading-tight">{row.label}</div>
                    <div className="text-[11px] text-ink-3 font-bengali leading-relaxed mt-0.5">{row.labelBn}</div>
                  </td>

                  {(['invoice', 'packingList', 'lc', 'blOrUd'] as EditableCol[]).map((col) => (
                    <td key={col} className="p-0 border-r border-line align-middle">
                      <input
                        type="text"
                        value={row[col]}
                        onChange={(e) => handleCellChange(idx, col, e.target.value)}
                        placeholder="—"
                        aria-label={`${row.label} ${col}`}
                        className="w-full h-full px-3 py-2.5 bg-transparent text-xs text-ink-1 font-bengali leading-relaxed tabular-nums placeholder:text-ink-3/40 focus-visible:outline-none focus-visible:bg-brand-soft/25 dark:focus-visible:bg-brand/15 focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-brand"
                      />
                    </td>
                  ))}

                  <td className="py-2 px-3 align-middle">
                    <div className="flex items-center gap-1.5">
                      {row.status === 'match' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-ok-solid/15 text-ok font-bold text-[10px] uppercase tracking-wider">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          {t('sheet.status_pass')}
                        </span>
                      )}
                      {row.status === 'mismatch' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-err-solid/15 text-err font-bold text-[10px] uppercase tracking-wider">
                          <AlertOctagon className="w-3 h-3" aria-hidden="true" />
                          {t('sheet.status_mismatch')}
                        </span>
                      )}
                      {row.status === 'missing' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-warn-solid/20 text-warn font-bold text-[10px] uppercase tracking-wider">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {t('sheet.status_pending')}
                        </span>
                      )}
                      {row.status === 'info' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-2 text-ink-3 font-semibold text-[10px] uppercase tracking-wider">
                          <Info className="w-3 h-3" aria-hidden="true" />
                          {t('sheet.status_info')}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-ink-3 mt-0.5 leading-snug">{row.note}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Completed vs Remaining Task Summary (also prints cleanly with the Excel Sheet!) */}
      {tasks.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-surface-1 border border-line p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-brand flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                {t('sheet.completed')}
              </span>
              <span className="text-xs font-mono tabular-nums text-ink-3">{completedTasks.length}</span>
            </div>
            {completedTasks.length === 0 ? (
              <p className="text-xs text-ink-3">{t('sheet.none_completed')}</p>
            ) : (
              <ul className="space-y-1.5">
                {completedTasks.map((task) => (
                  <li
                    key={task.title}
                    className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-ok-solid/10 text-ink-1"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 text-ok shrink-0" aria-hidden="true" />
                      {task.title}
                    </span>
                    <span className="text-[11px] text-ink-3 font-mono tabular-nums shrink-0">{task.dueLabel}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl bg-surface-1 border border-line p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-warn flex items-center gap-1.5">
                <Clock className="w-4 h-4" aria-hidden="true" />
                {t('sheet.remaining')}
              </span>
              <span className="text-xs font-mono tabular-nums text-ink-3">{remainingTasks.length}</span>
            </div>
            {remainingTasks.length === 0 ? (
              <p className="text-xs text-brand font-medium">
                {t('sheet.all_complete')}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {remainingTasks.map((task) => (
                  <li
                    key={task.title}
                    className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-warn-solid/12 text-ink-1"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Clock className="w-3.5 h-3.5 text-warn shrink-0" aria-hidden="true" />
                      {task.title}
                    </span>
                    <span className="text-[11px] text-ink-3 font-mono tabular-nums shrink-0">{task.dueLabel}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
