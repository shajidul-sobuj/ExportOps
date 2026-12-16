import { FileCheck2, ListChecks, Upload, UserCheck } from 'lucide-react';

const STEPS = [
  { n: 1, icon: Upload, title: 'Upload', body: 'Invoice, packing list, LC, B/L and UD as a PDF or a phone photo.' },
  { n: 2, icon: UserCheck, title: 'Confirm', body: 'Check each extracted value beside its source. Nothing is used until you do.' },
  { n: 3, icon: ListChecks, title: 'Check', body: '28 rules give the same result every time, with the reason and the fix.' },
  { n: 4, icon: FileCheck2, title: 'Submit', body: 'Clear the findings, then export the A4 Bank Submission Pack for your bank or C&F agent.' },
];

const CARD = 'flex flex-col rounded-2xl border border-line bg-canvas p-5 sm:p-6 gap-5';
const ACT = 'font-mono text-xs font-semibold tabular-nums text-ink-3';
const ACT_TITLE = 'font-display text-xl/[1.25] font-bold tracking-[-0.015em] text-ink-1';
const NOTE = 'text-sm text-ink-2 leading-relaxed';
const CHIP = 'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium';

export default function PrincipleActs({ h2, lead }: { h2: string; lead: string }) {
  return (
    <div className="space-y-12">
      <div className="max-w-2xl space-y-3">
        <h2 id="how-heading" className={h2}>
          AI reads. Rules judge. A person confirms.
        </h2>
        <p className={lead}>
          Three jobs, kept apart on purpose. The AI only drafts values, fixed rules make the call,
          and your team has the last word.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5">
        {/* 01 Reads */}
        <article className={CARD}>
          <div className="space-y-1">
            <p className={ACT}>01</p>
            <h3 className={ACT_TITLE}>Reads</h3>
          </div>
          <div aria-hidden="true" className="flex-1 flex flex-col justify-center space-y-2 rounded-xl border border-line bg-surface-1 p-3">
            <div className="rounded-lg border border-line bg-canvas px-3 py-2">
              <p className="text-xs text-ink-3">Seller</p>
              <p lang="bn" className="font-bengali leading-relaxed text-base text-ink-1">
                মেসার্স রহমান অ্যাপারেলস লিঃ
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-line-strong bg-canvas px-3 py-2">
              <div>
                <p className="text-xs text-ink-3">Buyer</p>
                <p className="text-sm text-ink-3">—</p>
              </div>
              <span className={`${CHIP} border-warn/40 bg-warn/10 text-warn`}>Unreadable · left blank</span>
            </div>
          </div>
          <p className="sr-only">
            Example: the seller name is kept exactly as printed in বাংলা. An unreadable buyer field is
            left blank with a warning.
          </p>
          <p className={NOTE}>
            OCR and AI draft each field from English and <span lang="bn" className="font-bengali leading-relaxed">বাংলা</span>{' '}
            text, kept as printed. If a field cannot be read, it stays blank. We never guess.
          </p>
        </article>

        {/* 02 Judges */}
        <article className={CARD}>
          <div className="space-y-1">
            <p className={ACT}>02</p>
            <h3 className={ACT_TITLE}>Judges</h3>
          </div>
          <div aria-hidden="true" className="flex-1 flex flex-col justify-center space-y-2 rounded-xl border border-line bg-surface-1 p-3">
            <div className="rounded-lg border border-err/40 bg-canvas px-3 py-2.5 space-y-1">
              <p className="flex items-center gap-2 text-sm font-semibold text-err">
                <span className="font-mono tabular-nums">R13</span>
                <span>Quantity mismatch</span>
              </p>
              <p className="text-xs text-ink-2 tabular-nums">
                Invoice <span className="whitespace-nowrap">12,040 pcs</span> vs Packing list{' '}
                <span className="whitespace-nowrap">12,000 pcs</span>
              </p>
            </div>
            <p className="px-1 text-xs text-ink-3">Same input, same result</p>
          </div>
          <p className="sr-only">
            Example: rule R13 Quantity mismatch. Invoice 12,040 pieces against packing list 12,000
            pieces. The same input always gives the same result.
          </p>
          <p className={NOTE}>
            Fixed rules compare the confirmed values across documents. No AI opinion is involved, so
            each finding comes with the reason and the fix.
          </p>
        </article>

        {/* 03 Confirms */}
        <article className={CARD}>
          <div className="space-y-1">
            <p className={ACT}>03</p>
            <h3 className={ACT_TITLE}>Confirms</h3>
          </div>
          <div aria-hidden="true" className="flex-1 flex flex-col justify-center space-y-2 rounded-xl border border-line bg-surface-1 p-3">
            <div className="flex items-center gap-2.5 rounded-lg border border-ok/40 bg-canvas px-3 py-2.5">
              <UserCheck className="h-4 w-4 shrink-0 text-ok" />
              <p className="text-sm text-ink-1">
                Confirmed by commercial officer ·{' '}
                <span className="tabular-nums">14:32</span> Asia/Dhaka
              </p>
            </div>
            <p className="px-1 text-xs text-ink-3">Logged in audit trail before rules run</p>
          </div>
          <p className="sr-only">
            Example audit line: confirmed by commercial officer at 14:32 Asia/Dhaka.
          </p>
          <p className={NOTE}>
            Every extracted value is a draft until a person confirms it beside the source page. Nothing
            is checked or exported before that, and each confirmation is logged.
          </p>
        </article>
      </div>

      <ol aria-label="How ExportOps works" className="grid grid-cols-1 lg:grid-cols-4 gap-0 lg:gap-6">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const last = i === STEPS.length - 1;
          return (
            <li key={s.n} className="relative flex gap-4 lg:block pb-8 lg:pb-0 last:pb-0">
              {/* connector: vertical on phone, horizontal on lg */}
              {!last && (
                <span
                  aria-hidden="true"
                  className="absolute left-[15px] top-8 bottom-0 w-px bg-line-strong lg:left-8 lg:right-[-1.5rem] lg:top-[15px] lg:bottom-auto lg:h-px lg:w-auto"
                />
              )}
              <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line-strong bg-canvas font-mono text-xs font-semibold tabular-nums text-ink-1">
                {s.n}
              </span>
              <div className="space-y-1.5 lg:mt-4">
                <h3 className="flex items-center gap-2 text-base/[1.35] font-bold font-display tracking-[-0.01em] text-ink-1">
                  <Icon className="h-4 w-4 text-ink-3" aria-hidden="true" />
                  {s.title}
                </h3>
                <p className="text-sm text-ink-2 leading-relaxed lg:pr-4">{s.body}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
