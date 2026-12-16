'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useHydratedReducedMotion } from '@/lib/hooks/use-hydrated-reduced-motion';
import {
  CheckCircle2,
  FileDown,
  FileUp,
  Landmark,
  ScanSearch,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type Step = {
  id: string;
  icon: LucideIcon;
  title: string;
  detail: string;
};

const STEPS: Step[] = [
  {
    id: 'upload',
    icon: FileUp,
    title: 'Upload',
    detail: 'Drop PDFs or phone photos of the invoice, packing list, LC, B/L and UD. The type is detected for you.',
  },
  {
    id: 'review',
    icon: ScanSearch,
    title: 'Review',
    detail: 'Every extracted field sits beside a highlighted box on the scan. Nothing is used until a person confirms it.',
  },
  {
    id: 'check',
    icon: ShieldCheck,
    title: 'Check',
    detail: '28 deterministic rules compare quantities, amounts, dates, ports and LC tolerance across all documents.',
  },
  {
    id: 'submit',
    icon: Landmark,
    title: 'Submit',
    detail: 'Export an A4 Bank Submission Pack with LC utilisation, then get 09:00 Dhaka reminders for every deadline.',
  },
];

const CYCLE_MS = 5200;

/**
 * "How it works" as four tabs that advance on their own (a solid bar shows the time left).
 * Autoplay pauses on hover or keyboard focus and is off under reduced motion; the tabs work
 * with the arrow keys.
 */
export default function WorkflowSteps() {
  const reduceMotion = useHydratedReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const autoplay = !reduceMotion && !paused;

  useEffect(() => {
    if (!autoplay) return;
    const id = window.setTimeout(() => setActive((a) => (a + 1) % STEPS.length), CYCLE_MS);
    return () => window.clearTimeout(id);
  }, [active, autoplay]);

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    const next = (active + dir + STEPS.length) % STEPS.length;
    setActive(next);
    document.getElementById(`wf-tab-${STEPS[next].id}`)?.focus();
  }

  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
    >
      <div
        role="tablist"
        aria-label="How ExportOps works"
        aria-orientation="vertical"
        onKeyDown={onKeyDown}
        className="lg:col-span-5 flex flex-col gap-2.5"
      >
        {STEPS.map((step, i) => {
          const Icon = step.icon;
          const selected = i === active;
          return (
            <button
              key={step.id}
              id={`wf-tab-${step.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`wf-panel-${step.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(i)}
              className={cn(
                'relative overflow-hidden text-left rounded-2xl border p-4 sm:p-5 transition-colors duration-200',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-focus/40',
                selected ? 'border-line-strong bg-surface-1 shadow-sm' : 'border-transparent hover:bg-surface-1/60',
              )}
            >
              <div className="flex items-start gap-3.5">
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors',
                    selected
                      ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0B1612]'
                      : 'bg-[#D2E3AA]/55 text-[#165144] dark:bg-[#165144]/40 dark:text-[#D2E3AA]',
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 space-y-1">
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-ink-3 tabular-nums">0{i + 1}</span>
                    <span className="text-sm font-semibold text-ink-1">{step.title}</span>
                  </span>
                  <span className={cn('block text-sm leading-relaxed', selected ? 'text-ink-2' : 'text-ink-3')}>
                    {step.detail}
                  </span>
                </span>
              </div>
              {selected && autoplay && (
                <span
                  key={`bar-${active}`}
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 h-0.5 w-full bg-[#165144] dark:bg-[#41B784] animate-fill-bar"
                  style={{ ['--fill-duration' as string]: `${CYCLE_MS}ms` }}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="lg:col-span-7">
        <div className="relative h-full min-h-[340px] rounded-2xl border border-line bg-surface-1 overflow-hidden">
          <div aria-hidden="true" className="absolute inset-0 bg-dot-grid opacity-60" />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={STEPS[active].id}
              id={`wf-panel-${STEPS[active].id}`}
              role="tabpanel"
              aria-labelledby={`wf-tab-${STEPS[active].id}`}
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="relative h-full p-5 sm:p-8 flex items-center justify-center"
            >
              <StepVisual id={STEPS[active].id} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('w-full max-w-md rounded-xl border border-line bg-surface-1 shadow-lg p-4 sm:p-5', className)}>
      {children}
    </div>
  );
}

function stagger(i: number, reduce: boolean | null) {
  return reduce
    ? {}
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        transition: { delay: 0.12 + i * 0.12, duration: 0.3, ease: [0.16, 1, 0.3, 1] as const },
      };
}

function StepVisual({ id }: { id: string }) {
  const reduce = useHydratedReducedMotion();

  if (id === 'upload') {
    const files = [
      ['INV-0412.pdf', 'Commercial Invoice'],
      ['PL-0412.jpg', 'Packing List'],
      ['LC-2026-0457.pdf', 'Letter of Credit'],
      ['BL-MAEU-88213.pdf', 'Bill of Lading'],
    ];
    return (
      <Card>
        <div className="rounded-lg border border-dashed border-line-strong bg-surface-2/60 px-4 py-5 text-center">
          <FileUp className="mx-auto h-5 w-5 text-brand" />
          <p className="mt-2 text-xs font-medium text-ink-1">Drop documents or take a photo</p>
          <p className="text-[11px] text-ink-3">PDF, JPG or PNG · English or বাংলা</p>
        </div>
        <ul className="mt-3 space-y-1.5">
          {files.map(([file, type], i) => (
            <motion.li
              key={file}
              {...stagger(i, reduce)}
              className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface-2/60 px-3 py-2"
            >
              <span className="truncate font-mono text-[11px] text-ink-1">{file}</span>
              <span className="shrink-0 rounded-full bg-brand-soft/40 px-2 py-0.5 text-[10px] font-semibold text-[#165144] dark:text-[#D2E3AA]">
                {type}
              </span>
            </motion.li>
          ))}
        </ul>
      </Card>
    );
  }

  if (id === 'review') {
    const fields = [
      ['Invoice No.', 'INV-0412'],
      ['Quantity', '12,040 pcs'],
      ['Amount', 'USD 117,992.00'],
      ['Seller', 'মেসার্স রহমান অ্যাপারেলস লিঃ'],
    ];
    return (
      <Card className="max-w-lg">
        <div className="grid grid-cols-5 gap-4">
          <div className="col-span-2 relative rounded-lg border border-line bg-surface-2 p-3 space-y-2 overflow-hidden">
            {[70, 90, 55, 80, 40, 65].map((w, i) => (
              <div key={i} className="h-1.5 rounded bg-line" style={{ width: `${w}%` }} />
            ))}
            <motion.div
              {...(reduce ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { delay: 0.3 } })}
              className="absolute left-2 right-6 top-[38px] h-4 rounded border-2 border-[#165144] dark:border-[#41B784] bg-[#41B784]/15"
            />
            <span className="pointer-events-none absolute inset-x-0 top-0 h-1/4 bg-brand/10 animate-scan-sweep" />
          </div>
          <ul className="col-span-3 space-y-2">
            {fields.map(([label, value], i) => (
              <motion.li key={label} {...stagger(i, reduce)} className="space-y-0.5">
                <span className="block text-[11px] text-ink-3">{label}</span>
                <span
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-md border px-2 py-1 text-xs text-ink-1',
                    i === 1 ? 'border-[#165144] dark:border-[#41B784] bg-brand-soft/30' : 'border-line bg-surface-2/60',
                  )}
                >
                  <span className={cn('truncate', label === 'Seller' ? 'font-bengali leading-relaxed' : 'font-mono tabular-nums')}>
                    {value}
                  </span>
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-ok" />
                </span>
              </motion.li>
            ))}
          </ul>
        </div>
      </Card>
    );
  }

  if (id === 'check') {
    const rows = [
      ['R02', 'Amount within LC limit (+5%)', 'pass'],
      ['R13', 'Quantity: invoice vs packing list', 'pass'],
      ['R20', 'Gross weight above net weight', 'pass'],
      ['R24', 'B/L on-board before latest shipment', 'warn'],
      ['R28', 'UD valid and linked to the LC', 'pass'],
    ] as const;
    return (
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold text-ink-1">Discrepancy check</span>
          <span className="font-mono text-[11px] tabular-nums text-ink-3">27 pass · 1 warning</span>
        </div>
        <ul className="space-y-1.5">
          {rows.map(([rid, title, res], i) => (
            <motion.li
              key={rid}
              {...stagger(i, reduce)}
              className={cn(
                'flex items-center gap-3 rounded-lg border px-3 py-2',
                res === 'warn' ? 'border-warn-solid/50 bg-warn-solid/10' : 'border-line bg-surface-2/60',
              )}
            >
              <span className="w-8 font-mono text-[11px] font-semibold text-brand">{rid}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-ink-1">{title}</span>
              <span
                className={cn(
                  'text-[10px] font-semibold uppercase tracking-wider',
                  res === 'warn' ? 'text-warn' : 'text-ok',
                )}
              >
                {res === 'warn' ? '2 days left' : 'Pass'}
              </span>
            </motion.li>
          ))}
        </ul>
      </Card>
    );
  }

  return (
    <Card className="max-w-sm">
      <div className="rounded-lg border border-line bg-surface-2/60 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-ink-1">Bank Submission Pack</span>
          <span className="font-mono text-[10px] text-ink-3">A4 · 6 pages</span>
        </div>
        <ul className="space-y-1.5 text-xs text-ink-2">
          {['Cover & LC summary', 'Document checklist', '28-rule result sheet', 'LC utilisation'].map((item, i) => (
            <motion.li key={item} {...stagger(i, reduce)} className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-ok" />
              {item}
            </motion.li>
          ))}
        </ul>
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-ink-3">
            <span>LC-2026-0457</span>
            <span className="font-mono tabular-nums text-ink-1">93.6% of limit</span>
          </div>
          <div className="h-1.5 rounded-full bg-line overflow-hidden">
            <div
              className="h-full w-[93.6%] rounded-full bg-[#165144] dark:bg-[#41B784] animate-fill-bar"
              style={{ ['--fill-duration' as string]: '900ms' }}
            />
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-[#165144] dark:bg-[#41B784] px-3 py-2 text-xs font-semibold text-white dark:text-[#0B1612]">
        <FileDown className="h-3.5 w-3.5" /> Download PDF
      </div>
    </Card>
  );
}
