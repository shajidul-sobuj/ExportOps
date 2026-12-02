import Link from 'next/link';
import { Check } from 'lucide-react';

const TIERS = [
  {
    name: 'Pilot',
    price: 'Free for 30 days',
    description: 'Try ExportOps with your own shipping documents before committing.',
    features: ['20 shipments / month', '100 documents / month', '3 team seats', 'Full R01–R23 rule engine & BondIQ'],
    cta: 'Start free 30-day pilot',
    href: '/signup',
    highlight: false,
  },
  {
    name: 'Starter',
    price: '[FILL: Starter price — proposed USD 49/mo]',
    description: 'For small garment exporters shipping regularly against LCs.',
    features: ['100 shipments / month', '500 documents / month', '5 team seats', 'Daily email deadline digests'],
    cta: 'Request Starter plan',
    href: '/signup',
    highlight: true,
  },
  {
    name: 'Growth',
    price: '[FILL: Growth price — proposed USD 129/mo]',
    description: 'For growing factories and multi-line export documentation teams.',
    features: ['500 shipments / month', '2,500 documents / month', '15 team seats', 'Priority onboarding support'],
    cta: 'Request Growth plan',
    href: '/signup',
    highlight: false,
  },
  {
    name: 'Enterprise / Agents',
    price: 'Custom',
    description: 'For large exporters, buying houses, and C&F agents.',
    features: ['Unlimited shipments', 'Unlimited documents', 'Unlimited seats', 'Dedicated support'],
    cta: 'Contact us',
    href: '/signup',
    highlight: false,
  },
];

export default function PricingPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-12">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-ink-1">Simple, predictable pricing</h1>
        <p className="text-sm sm:text-base text-ink-3">
          Start with a free 30-day pilot. Upgrade anytime from Settings via manual invoice (bank transfer or bKash).
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {TIERS.map((t) => (
          <div
            key={t.name}
            className={`rounded-2xl p-6 flex flex-col justify-between space-y-6 border ${
              t.highlight
                ? 'bg-emerald-500/[0.06] border-emerald-500/40'
                : 'bg-surface-1 border-line'
            }`}
          >
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-ink-1">{t.name}</h2>
                <div className="mt-2 text-base font-mono font-semibold text-emerald-400">{t.price}</div>
                <p className="mt-2 text-xs text-ink-3">{t.description}</p>
              </div>
              <ul className="space-y-2 text-xs text-ink-2">
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href={t.href}
              className={`block text-center rounded-lg py-2.5 text-xs font-semibold transition-colors ${
                t.highlight
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'border border-line-strong bg-surface-2 hover:bg-white/[0.06] text-ink-1'
              }`}
            >
              {t.cta}
            </Link>
          </div>
        ))}
      </div>

      <section className="rounded-2xl bg-surface-1 border border-line p-6 space-y-2 text-sm text-ink-3">
        <h2 className="text-base font-semibold text-ink-1">Manual billing &amp; payment instructions (v1)</h2>
        <p>
          To upgrade, click <strong>Request upgrade</strong> in Settings. We will confirm within 1
          business day and issue an invoice payable via bank transfer or bKash.
        </p>
        <p className="text-xs text-amber-300 font-mono">
          [FILL: bank transfer account details, bKash merchant number, and invoicing process]
        </p>
      </section>
    </div>
  );
}
