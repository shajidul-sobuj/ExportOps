import type React from 'react';
import Link from 'next/link';
import { ArrowRight, BellRing, FileCheck2, Landmark, Languages, ListChecks } from 'lucide-react';

/** Static capabilities bento: বাংলা Review Studio, BondIQ balances, Dhaka-time alerts, rules, Bank Pack. */
export default function CapabilitiesBento() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-6 gap-4 sm:gap-5">
      {/* Review Studio — the wide card */}
      <article className="reveal-on-scroll md:col-span-4 md:row-span-2 rounded-2xl border border-line bg-surface-1 p-6 sm:p-7 flex flex-col gap-6">
        <div className="space-y-2 max-w-md">
          <Languages className="h-5 w-5 text-brand" aria-hidden="true" />
          <h3 className="text-lg font-bold font-sans tracking-normal text-ink-1">
            Review Studio reads <span className="font-bengali leading-relaxed">বাংলা</span> as printed
          </h3>
          <p className="text-sm text-ink-2 leading-relaxed">
            Stamped invoices and Bangla party names keep their exact Unicode script. Every value sits
            beside a box on its source page, and nothing is checked until a person confirms it.
          </p>
        </div>
        <div aria-hidden="true" className="relative mt-auto rounded-xl border border-line bg-surface-2/60 p-4 sm:p-5 overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="relative rounded-lg border border-line bg-surface-1 p-4 space-y-2.5 overflow-hidden">
              <p className="-mx-1.5 rounded border-2 border-[#165144] dark:border-[#41B784] px-1.5 py-0.5 font-bengali leading-relaxed text-sm text-ink-1">
                মেসার্স রহমান অ্যাপারেলস লিঃ
              </p>
              <p className="font-bengali leading-relaxed text-xs text-ink-2">আশুলিয়া, সাভার, ঢাকা-১৩৪৯</p>
              <div className="h-1.5 w-3/4 rounded bg-line" />
              <div className="h-1.5 w-1/2 rounded bg-line" />
              <span className="pointer-events-none absolute inset-x-0 top-0 h-1/4 bg-brand/10 animate-scan-sweep" />
            </div>
            <dl className="space-y-2 text-xs">
              <div className="rounded-lg border border-[#165144] dark:border-[#41B784] bg-brand-soft/30 px-3 py-2">
                <dt className="text-[11px] text-ink-3">Seller</dt>
                <dd className="font-bengali leading-relaxed text-ink-1">মেসার্স রহমান অ্যাপারেলস লিঃ</dd>
              </div>
              <div className="rounded-lg border border-line bg-surface-1 px-3 py-2">
                <dt className="text-[11px] text-ink-3">Matched to LC beneficiary</dt>
                <dd className="text-ink-1">Rahman Apparels Ltd. · R07 pass</dd>
              </div>
            </dl>
          </div>
        </div>
      </article>

      <Feature
        icon={Landmark}
        title="BondIQ: LC and UD balances"
        body="Every LC keeps its balance, tolerance band and expiry countdown; BGMEA / BKMEA UDs and bonded fabric use are tracked shipment by shipment."
      />
      <Feature
        icon={BellRing}
        title="09:00 Asia/Dhaka digest"
        body="A morning email and live in-app alerts before an LC expires, a latest shipment date passes or a UD runs short."
      />
      <Feature
        className="md:col-span-3"
        icon={ListChecks}
        title="R01–R28, in plain code"
        body="Currency, amounts, dates, parties, quantities, cartons and weights. Each finding gives the reason and the fix."
        href="/help#rules"
        linkLabel="Browse the rule catalogue"
      />
      <Feature
        className="md:col-span-3"
        icon={FileCheck2}
        title="A4 Bank Pack"
        body="A clean submission summary with LC utilisation for your bank or C&F agent, once every error is cleared."
      />
    </div>
  );
}

function Feature({
  icon: Icon,
  title,
  body,
  className = 'md:col-span-2',
  href,
  linkLabel,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
  className?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <article
      className={`reveal-on-scroll rounded-2xl border border-line bg-surface-1 p-6 space-y-3 ${className}`}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D2E3AA]/55 text-[#165144] dark:bg-[#165144]/40 dark:text-[#D2E3AA]">
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <div className="space-y-1.5">
        <h3 className="text-base font-bold font-display text-ink-1">{title}</h3>
        <p className="text-sm text-ink-2 leading-relaxed">{body}</p>
        {href && linkLabel && (
          <Link
            href={href}
            className="inline-flex items-center gap-1.5 pt-1 text-sm font-semibold text-[#165144] dark:text-[#41B784] hover:underline"
          >
            <span>{linkLabel}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </article>
  );
}
