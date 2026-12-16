import React from 'react';
import { BellRing, FileBadge2, Languages, Wallet } from 'lucide-react';

/** "Made for Bangladesh RMG" feature grid: বাংলা OCR, UD tracking, Dhaka-time alerts, local pricing. */
export default function BangladeshBento() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-6 gap-4 sm:gap-5">
      {/* বাংলা OCR — the wide card */}
      <article className="reveal-on-scroll md:col-span-4 md:row-span-2 rounded-2xl border border-line bg-surface-1 p-6 sm:p-7 flex flex-col gap-6">
        <div className="space-y-2 max-w-md">
          <Languages className="h-5 w-5 text-brand" />
          <h3 className="text-lg font-bold font-sans tracking-normal text-ink-1">
            Reads <span className="font-bengali">বাংলা</span> as printed
          </h3>
          <p className="text-sm text-ink-2 leading-relaxed">
            Stamped invoices and Bangla party names keep their exact Unicode script. Each value is
            linked to a box on the scan so your team can check it in seconds.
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
        icon={FileBadge2}
        title="BGMEA / BKMEA UD tracking"
        body="BondIQ follows every UD and back-to-back LC, and warns before validity or quantity runs out."
      />
      <Feature
        icon={BellRing}
        title="09:00 Dhaka alerts"
        body="A 09:00 Dhaka email digest and live in-app alerts for expiring LCs, late shipment dates and open errors (WhatsApp Cloud API ready)."
      />
      <Feature
        className="md:col-span-6"
        icon={Wallet}
        title="Priced for local exporters"
        body="Start with a free 30-day pilot. Pay monthly in BDT or USD by bank transfer, bKash or SSLCommerz, with seats for your whole commercial team."
        wide
      />
    </div>
  );
}

function Feature({
  icon: Icon,
  title,
  body,
  className = 'md:col-span-2',
  wide = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
  className?: string;
  wide?: boolean;
}) {
  return (
    <article
      className={`reveal-on-scroll rounded-2xl border border-line bg-surface-1 p-6 ${
        wide ? 'flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6' : 'space-y-2'
      } ${className}`}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D2E3AA]/55 text-[#165144] dark:bg-[#165144]/40 dark:text-[#D2E3AA]">
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <div className="space-y-1.5">
        <h3 className="text-base font-bold font-display text-ink-1">{title}</h3>
        <p className="text-sm text-ink-2 leading-relaxed">{body}</p>
      </div>
    </article>
  );
}
