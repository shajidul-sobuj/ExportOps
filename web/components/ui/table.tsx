import * as React from 'react';
import { cn } from '@/lib/utils';

/** Scroll container + table. Numbers: pass `numeric` to Th/Td for right-aligned tabular figures. */
export function Table({ className, children, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn('w-full border-collapse text-sm tabular-nums', className)} {...props}>
        {children}
      </table>
    </div>
  );
}

export function THead({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn('border-y border-line bg-surface-2/60', className)} {...props} />;
}

export function TBody({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn('divide-y divide-line', className)} {...props} />;
}

export function Tr({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn('transition-colors hover:bg-surface-2/40', className)} {...props} />;
}

interface CellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  numeric?: boolean;
}

export function Th({ className, numeric, ...props }: React.ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return (
    <th
      scope="col"
      className={cn(
        'h-9 px-4 text-left align-middle text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3 whitespace-nowrap',
        numeric && 'text-right',
        className
      )}
      {...props}
    />
  );
}

export function Td({ className, numeric, ...props }: CellProps) {
  return <td className={cn('px-4 py-3 align-middle text-ink-2', numeric && 'text-right tabular-nums whitespace-nowrap', className)} {...props} />;
}
