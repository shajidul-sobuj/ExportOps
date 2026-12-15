import { Skeleton } from '@/components/ui/feedback';
import { cn } from '@/lib/utils';

/**
 * Route-level loading placeholders. Each mirrors the layout of the page it stands in for, so the
 * content does not jump when it arrives. Used by the `loading.tsx` files under app/(workspace).
 */

function Frame({ children, label = 'Loading page' }: { children: React.ReactNode; label?: string }) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className="space-y-6">
      {children}
      <span className="sr-only">{label}…</span>
    </div>
  );
}

function HeaderSkeleton({ actions = 1, breadcrumb = false }: { actions?: number; breadcrumb?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-2">
        {breadcrumb && <Skeleton className="h-3 w-40" />}
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-4 w-72 max-w-[70vw]" />
      </div>
      <div className="flex gap-2">
        {Array.from({ length: actions }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-28 rounded-lg" />
        ))}
      </div>
    </div>
  );
}

function StatRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="space-y-3 rounded-xl border border-line bg-surface-1 p-4">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-7 w-14" />
          <Skeleton className="h-3 w-24" />
        </div>
      ))}
    </div>
  );
}

function CardSkeleton({ lines = 4, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn('space-y-3 rounded-xl border border-line bg-surface-1 p-5', className)}>
      <Skeleton className="h-4 w-1/3" />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={cn('h-3', i === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6, columns = 5, toolbar = true }: { rows?: number; columns?: number; toolbar?: boolean }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface-1">
      {toolbar && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-4">
          <Skeleton className="h-9 w-full max-w-xs rounded-lg" />
          <Skeleton className="h-8 w-20 rounded-full" />
          <Skeleton className="h-8 w-24 rounded-full" />
          <Skeleton className="h-8 w-20 rounded-full" />
        </div>
      )}
      <div className="divide-y divide-line">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex items-center gap-4 px-4 py-3.5">
            {Array.from({ length: columns }).map((_, c) => (
              <Skeleton
                key={c}
                className={cn('h-3.5', c === 0 ? 'w-1/4' : 'hidden flex-1 sm:block', c === columns - 1 && 'max-w-[5rem]')}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <Frame label="Loading dashboard">
      <HeaderSkeleton actions={2} />
      <StatRowSkeleton />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <TableSkeleton rows={5} toolbar={false} />
        <CardSkeleton lines={5} />
      </div>
    </Frame>
  );
}

export function ListPageSkeleton({ stats = false, rows = 8 }: { stats?: boolean; rows?: number }) {
  return (
    <Frame>
      <HeaderSkeleton />
      {stats && <StatRowSkeleton />}
      <TableSkeleton rows={rows} />
    </Frame>
  );
}

export function DetailPageSkeleton() {
  return (
    <Frame label="Loading details">
      <HeaderSkeleton actions={2} breadcrumb />
      <div className="flex gap-2 border-b border-line pb-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-7 w-24 rounded-md" />
        ))}
      </div>
      <StatRowSkeleton />
      <div className="grid gap-4 lg:grid-cols-2">
        <CardSkeleton lines={5} />
        <CardSkeleton lines={5} />
      </div>
    </Frame>
  );
}

export function ReviewSkeleton() {
  return (
    <Frame label="Loading review">
      <HeaderSkeleton actions={0} breadcrumb />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-[60vh] rounded-xl lg:h-[calc(100vh-14rem)]" />
        <div className="space-y-4">
          <CardSkeleton lines={2} />
          <CardSkeleton lines={6} />
          <CardSkeleton lines={4} />
        </div>
      </div>
    </Frame>
  );
}

export function SettingsSkeleton() {
  return (
    <Frame label="Loading settings">
      <HeaderSkeleton actions={0} />
      <div className="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        <div className="hidden space-y-2 lg:block">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full rounded-md" />
          ))}
        </div>
        <div className="space-y-4">
          <CardSkeleton lines={4} />
          <CardSkeleton lines={3} />
          <CardSkeleton lines={4} />
        </div>
      </div>
    </Frame>
  );
}

export function FormPageSkeleton() {
  return (
    <Frame>
      <HeaderSkeleton actions={0} breadcrumb />
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <CardSkeleton lines={6} />
        <CardSkeleton lines={3} />
      </div>
    </Frame>
  );
}
