'use client';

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
    notify('Spreadsheet reset to scanned OCR values', 'info');
  }

  function handleDownloadExcel() {
    const xml = buildExcelWorkbookXml({
      shipmentRef,
      buyerName,
      generatedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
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
    notify('Excel workbook (.xls) downloaded with OCR Sheet + Scheduler tabs', 'success');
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
    notify('UTF-8 CSV downloaded (Excel Bengali-ready)', 'success');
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
          <div className="w-10 h-10 rounded-xl bg-[#165144] text-[#D2E3AA] flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-ink-1">
                OCR Export Compliance Sheet —{' '}
                <span className="font-mono text-[#165144] dark:text-[#41B784]">{shipmentRef}</span>
              </h2>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#41B784]/15 text-[#165144] dark:text-[#41B784] font-semibold">
                <CheckCircle2 className="w-3 h-3" />
                {counts.match} matched
              </span>
              {counts.mismatch > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DD5555]/15 text-[#DD5555] font-semibold">
                  <AlertOctagon className="w-3 h-3" />
                  {counts.mismatch} mismatch{counts.mismatch > 1 ? 'es' : ''}
                </span>
              )}
              {counts.missing > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFC352]/18 text-amber-800 dark:text-[#EFC352] font-semibold">
                  <Clock className="w-3 h-3" />
                  {counts.missing} pending
                </span>
              )}
              <span className="text-ink-3 hidden sm:inline">· Click any cell to edit inline</span>
            </div>
          </div>
        </div>

        <div className="print:hidden flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 text-xs font-semibold text-ink-2 hover:text-ink-1 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 text-xs font-semibold text-ink-1 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#165144] dark:text-[#41B784]" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0b1612] text-xs font-semibold transition-colors shadow-sm"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Download Excel (.xls)</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#165144]/35 dark:border-[#41B784]/40 bg-[#D2E3AA]/40 dark:bg-[#41B784]/12 hover:bg-[#D2E3AA]/65 dark:hover:bg-[#41B784]/20 text-[#165144] dark:text-[#D2E3AA] text-xs font-semibold transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Sheet</span>
          </button>
        </div>
      </div>

      {/* Print-only Header */}
      <div className="hidden print:block border-b-2 border-[#165144] pb-3 mb-3">
        <div className="text-lg font-bold text-[#165144]">
          ExportOps — Pre-Shipment OCR Compliance Sheet
        </div>
        <div className="text-xs text-slate-600 mt-1">
          Shipment: {shipmentRef} · Buyer: {buyerName || 'Not set'} · Planned Ship Date:{' '}
          {plannedShipDate || 'TBD'}
        </div>
      </div>

      {/* Excel-Style Spreadsheet Grid */}
      <div className="rounded-2xl bg-surface-1 border border-line-strong overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs min-w-[880px]">
            <thead>
              {/* Excel Column Letters Row */}
              <tr className="bg-surface-2/90 border-b border-line text-[10px] font-mono text-ink-3 text-center">
                <th className="w-9 py-1 border-r border-line">#</th>
                <th className="py-1 border-r border-line">A</th>
                <th className="py-1 border-r border-line">B</th>
                <th className="py-1 border-r border-line">C</th>
                <th className="py-1 border-r border-line">D</th>
                <th className="py-1 border-r border-line">E</th>
                <th className="py-1">F</th>
              </tr>
              {/* Column Titles */}
              <tr className="bg-[#165144] text-white text-left">
                <th className="w-9 py-2.5 px-2 text-center font-mono text-[11px] border-r border-white/15">
                  Row
                </th>
                <th className="py-2.5 px-3 font-semibold border-r border-white/15 w-[190px]">
                  Field / Metric
                </th>
                <th className="py-2.5 px-3 font-semibold border-r border-white/15">
                  Commercial Invoice
                </th>
                <th className="py-2.5 px-3 font-semibold border-r border-white/15">
                  Packing List
                </th>
                <th className="py-2.5 px-3 font-semibold border-r border-white/15">
                  Letter of Credit (L/C)
                </th>
                <th className="py-2.5 px-3 font-semibold border-r border-white/15">
                  Bill of Lading / UD
                </th>
                <th className="py-2.5 px-3 font-semibold w-[165px]">OCR Check</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row, idx) => (
                <tr
                  key={row.key}
                  className={`transition-colors ${
                    row.status === 'mismatch'
                      ? 'bg-[#DD5555]/[0.06]'
                      : idx % 2 === 1
                        ? 'bg-surface-2/35'
                        : 'bg-surface-1'
                  }`}
                >
                  <td className="py-2 px-2 text-center font-mono text-[11px] text-ink-3 bg-surface-2/60 border-r border-line select-none">
                    {idx + 1}
                  </td>
                  <td className="py-2 px-3 border-r border-line">
                    <div className="font-semibold text-ink-1 leading-tight">{row.label}</div>
                    <div className="text-[11px] text-ink-3 font-bengali mt-0.5">{row.labelBn}</div>
                  </td>

                  {(['invoice', 'packingList', 'lc', 'blOrUd'] as EditableCol[]).map((col) => (
                    <td key={col} className="p-0 border-r border-line align-middle">
                      <input
                        type="text"
                        value={row[col]}
                        onChange={(e) => handleCellChange(idx, col, e.target.value)}
                        placeholder="—"
                        aria-label={`${row.label} ${col}`}
                        className="w-full h-full px-3 py-2.5 bg-transparent text-xs text-ink-1 font-bengali placeholder:text-ink-3/40 focus:outline-none focus:bg-[#D2E3AA]/25 dark:focus:bg-[#41B784]/15 focus:ring-1 focus:ring-inset focus:ring-[#165144] dark:focus:ring-[#41B784]"
                      />
                    </td>
                  ))}

                  <td className="py-2 px-3 align-middle">
                    <div className="flex items-center gap-1.5">
                      {row.status === 'match' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#41B784]/15 text-[#165144] dark:text-[#41B784] font-bold text-[10px] uppercase tracking-wider">
                          <CheckCircle2 className="w-3 h-3" />
                          Pass
                        </span>
                      )}
                      {row.status === 'mismatch' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#DD5555]/15 text-[#b83232] dark:text-[#FCA5A5] font-bold text-[10px] uppercase tracking-wider">
                          <AlertOctagon className="w-3 h-3" />
                          Mismatch
                        </span>
                      )}
                      {row.status === 'missing' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EFC352]/20 text-amber-800 dark:text-[#EFC352] font-bold text-[10px] uppercase tracking-wider">
                          <Clock className="w-3 h-3" />
                          Pending
                        </span>
                      )}
                      {row.status === 'info' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-2 text-ink-3 font-semibold text-[10px] uppercase tracking-wider">
                          <Info className="w-3 h-3" />
                          Info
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
              <span className="text-xs font-bold uppercase tracking-wider text-[#165144] dark:text-[#41B784] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Completed (<span className="font-bengali">কি কি হয়েছে</span>)
              </span>
              <span className="text-xs font-mono text-ink-3">{completedTasks.length}</span>
            </div>
            {completedTasks.length === 0 ? (
              <p className="text-xs text-ink-3">No milestones completed yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {completedTasks.map((t) => (
                  <li
                    key={t.title}
                    className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-[#41B784]/10 text-ink-1"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#41B784] shrink-0" />
                      {t.title}
                    </span>
                    <span className="text-[11px] text-ink-3 font-mono shrink-0">{t.dueLabel}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl bg-surface-1 border border-line p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-[#EFC352] flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                Remaining (<span className="font-bengali">কি বাকি আছে</span>)
              </span>
              <span className="text-xs font-mono text-ink-3">{remainingTasks.length}</span>
            </div>
            {remainingTasks.length === 0 ? (
              <p className="text-xs text-[#165144] dark:text-[#41B784] font-medium">
                All export compliance milestones are complete! Ready to ship.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {remainingTasks.map((t) => (
                  <li
                    key={t.title}
                    className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-[#EFC352]/12 text-ink-1"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-[#EFC352] shrink-0" />
                      {t.title}
                    </span>
                    <span className="text-[11px] text-ink-3 font-mono shrink-0">{t.dueLabel}</span>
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
