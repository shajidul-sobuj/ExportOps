import Link from 'next/link';
import { FileUp, PackagePlus, ShieldAlert, Users } from 'lucide-react';
import { getAuthContext } from '@/lib/auth/tenancy';

export default async function DashboardPage() {
  const ctx = await getAuthContext();
  const companyName = ctx?.activeCompany?.name ?? 'Your company';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-1">Control Tower</h1>
        <p className="mt-1 text-sm text-ink-3">
          What is at risk this week for <span className="text-ink-1 font-medium">{companyName}</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Shipments with open errors', value: '0', href: '/shipments' },
          { label: 'LCs expiring within 14 days', value: '0', href: '/bonds' },
          { label: 'Bonds expiring within 14 days', value: '0', href: '/bonds' },
          { label: 'Missing required documents', value: '0', href: '/shipments' },
        ].map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="rounded-xl bg-surface-1 border border-line p-4 hover:border-line-strong transition-colors"
          >
            <div className="text-xs text-ink-3">{card.label}</div>
            <div className="mt-2 text-2xl font-bold font-mono text-ink-1">{card.value}</div>
          </Link>
        ))}
      </div>

      <section
        aria-label="Empty workspace state"
        className="rounded-2xl bg-surface-1 border border-line-strong p-8 text-center space-y-4"
      >
        <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-ink-1">
            Nothing at risk right now. Upload an LC or create a shipment to get started.
          </h2>
          <p className="text-sm text-ink-3 max-w-md mx-auto">
            Upload a letter of credit or create your first shipment workspace to start catching discrepancies before bank submission.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/bonds"
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-4 py-2.5 transition-colors"
          >
            <FileUp className="w-4 h-4" />
            <span>Upload an LC</span>
          </Link>
          <Link
            href="/shipments"
            className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface-2 hover:bg-white/[0.06] text-ink-1 font-medium text-sm px-4 py-2.5 transition-colors"
          >
            <PackagePlus className="w-4 h-4" />
            <span>Create a shipment</span>
          </Link>
          <Link
            href="/settings"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-transparent hover:bg-white/[0.04] text-ink-2 text-sm px-4 py-2.5 transition-colors"
          >
            <Users className="w-4 h-4" />
            <span>Invite a teammate</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
