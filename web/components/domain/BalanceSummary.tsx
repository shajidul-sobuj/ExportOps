import React from 'react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface BalanceFigure {
  label: string;
  value: React.ReactNode;
  tone?: 'neutral' | 'ok' | 'err';
  hint?: React.ReactNode;
}

/** Balance card shared by LC and bond / UD detail pages: four figures over one BalanceBar. */
export default function BalanceSummary({
  title = 'Balance',
  figures,
  bar,
  action,
}: {
  title?: string;
  figures: BalanceFigure[];
  bar: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader title={title} action={action} />
      <CardBody className="space-y-5">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {figures.map((f) => (
            <div key={f.label} className="min-w-0">
              <dt className="text-xs text-ink-3">{f.label}</dt>
              <dd
                className={cn(
                  'mt-1 truncate text-lg font-semibold tabular-nums',
                  f.tone === 'err' ? 'text-err' : f.tone === 'ok' ? 'text-ok' : 'text-ink-1'
                )}
              >
                {f.value}
              </dd>
              {f.hint && <dd className="mt-0.5 text-xs tabular-nums text-ink-3">{f.hint}</dd>}
            </div>
          ))}
        </dl>
        {bar}
      </CardBody>
    </Card>
  );
}

/** "Label: value" row for terms lists on detail pages. */
export function TermRow({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
      <dt className="shrink-0 text-ink-3">{label}</dt>
      <dd className={cn('min-w-0 text-right font-medium tabular-nums text-ink-1', mono && 'font-mono')}>{children}</dd>
    </div>
  );
}
