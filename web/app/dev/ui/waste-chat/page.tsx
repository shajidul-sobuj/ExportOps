import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ThemeToggle from '@/components/domain/ThemeToggle';
import WasteChatWidget from '@/components/ui/WasteChatWidget';
import { SAMPLE_STAFF_CONTACT } from '@/lib/waste-chat-sample';

export const metadata: Metadata = {
  title: 'Household Waste Disposal — City of Northbrook (Sample)',
  description: 'Sample municipal waste disposal page showcasing an accessible chat launch widget.',
  robots: { index: false, follow: false },
};

const COLLECTION_DAYS = [
  { district: 'North District (sample)', trash: 'Monday', recycling: 'Every 2nd Monday' },
  { district: 'Central District (sample)', trash: 'Tuesday', recycling: 'Every 2nd Tuesday' },
  { district: 'South District (sample)', trash: 'Thursday', recycling: 'Every 2nd Thursday' },
];

/**
 * Lightly drawn fictional municipal host page so the fixed bottom-right chat launcher,
 * speech bubble, and 360px chat window are the clear visual focus without ever covering
 * body copy or form controls.
 */
export default function WasteDisposalChatPage() {
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_DEV_UI !== 'true') notFound();
  return (
    <div className="min-h-screen bg-canvas text-ink-1">
      {/* Lightly drawn municipal header */}
      <header className="border-b border-line bg-surface-1/80">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-2 font-mono text-xs font-semibold text-ink-2">
              CN
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink-1 truncate">City of Northbrook</p>
              <p className="text-[11px] text-ink-3 truncate">Sample municipal portal</p>
            </div>
          </div>

          <nav aria-label="Municipal navigation" className="hidden md:flex items-center gap-6 text-xs text-ink-3">
            <span>Services</span>
            <span className="font-semibold text-ink-1">Waste &amp; Recycling</span>
            <span>Permits</span>
            <span>Contact</span>
          </nav>

          <ThemeToggle />
        </div>
      </header>

      {/*
        Reserve right padding on desktop (lg:pr-[420px]) so the fixed 360px chat window and
        64px launcher at bottom-right never overlap host headings, body copy, or tables.
      */}
      <main className="max-w-6xl mx-auto px-6 py-12 pb-32 lg:pr-[420px]">
        <article className="max-w-2xl space-y-10">
          <div className="space-y-3">
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-ink-3">
              Public Works · Sample content
            </p>
            <h1 className="font-display text-3xl/[1.18] sm:text-4xl/[1.15] font-bold tracking-[-0.02em] text-ink-1">
              Household Waste &amp; Recycling Disposal
            </h1>
            <p className="text-sm sm:text-base text-ink-2 leading-relaxed">
              This sample municipal page explains weekly curbside trash pickup, recycling guidelines,
              and bulky-item collection for the fictional City of Northbrook.
            </p>
          </div>

          <section aria-labelledby="schedule-heading" className="space-y-3">
            <h2
              id="schedule-heading"
              className="font-display text-xl/[1.25] font-bold text-ink-1"
            >
              Weekly curbside schedule
            </h2>
            <p className="text-sm text-ink-2 leading-relaxed">
              Place sealed household bins at the curb by 06:30 on your district&apos;s collection
              morning. During public holidays, pickup shifts forward by one business day.
            </p>

            <div className="overflow-hidden rounded-xl border border-line bg-surface-1/70">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-line bg-surface-2/60 text-[11px] uppercase tracking-[0.06em] text-ink-3">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">District</th>
                    <th className="px-4 py-2.5 font-semibold">Household trash</th>
                    <th className="px-4 py-2.5 font-semibold">Recycling</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-ink-2">
                  {COLLECTION_DAYS.map((row) => (
                    <tr key={row.district}>
                      <td className="px-4 py-3 font-medium text-ink-1">{row.district}</td>
                      <td className="px-4 py-3">{row.trash}</td>
                      <td className="px-4 py-3">{row.recycling}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="sorting-heading" className="space-y-2.5">
            <h2 id="sorting-heading" className="font-display text-xl/[1.25] font-bold text-ink-1">
              Sorting &amp; bulky items
            </h2>
            <p className="text-sm text-ink-2 leading-relaxed">
              Keep paper, flattened cardboard, metal cans, and rinsed bottles loose inside the blue
              recycling bin. Furniture and large appliances require a bulky-item pickup booking
              at least 48 hours ahead.
            </p>
          </section>

          <section aria-labelledby="contact-heading" className="space-y-2.5 border-t border-line pt-6">
            <h2 id="contact-heading" className="font-display text-lg font-bold text-ink-1">
              Waste Desk contact (sample)
            </h2>
            <p className="text-sm text-ink-2 leading-relaxed">
              Speak directly with municipal staff at{' '}
              <span className="font-mono font-semibold text-ink-1">
                {SAMPLE_STAFF_CONTACT.phone}
              </span>{' '}
              ({SAMPLE_STAFF_CONTACT.hours}) or email{' '}
              <span className="font-mono text-ink-1">{SAMPLE_STAFF_CONTACT.email}</span>.
            </p>
          </section>
        </article>
      </main>

      <WasteChatWidget />
    </div>
  );
}
