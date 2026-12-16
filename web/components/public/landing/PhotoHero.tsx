import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight } from 'lucide-react';

/**
 * Photo-led landing hero.
 * - Desktop (md+): one full-bleed photo with a dark gradient rising from the bottom; white copy sits
 *   on the dark lower part. The hero is shorter than the viewport so the next heading peeks in.
 * - Phone: photo on top (16:10, no text over it), copy and a full-width primary button below.
 * The photo is decorative (alt=""): the h1 carries the meaning. It is a sample photo, so it says so.
 * Contrast of the copy against the photo is asserted in e2e/landing.spec.ts — re-run it when the
 * photo changes.
 */
export default function PhotoHero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="dark-stage relative isolate overflow-hidden bg-[#041412] text-white md:flex md:min-h-[max(34rem,calc(100svh_-_12rem))] md:items-end"
    >
      <div className="relative aspect-[16/10] md:absolute md:inset-0 md:aspect-auto">
        <Image
          src="/images/cargo-terminal.jpg"
          alt=""
          width={1376}
          height={768}
          priority
          quality={70}
          sizes="100vw"
          className="h-full w-full object-cover object-[60%_50%] md:object-[50%_35%]"
        />
        {/* Desktop only: dark gradient fading upwards behind the copy. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 hidden md:block bg-gradient-to-t from-[#041412] from-10% via-[#041412]/70 via-50% to-[#041412]/0"
        />
      </div>

      <div className="relative w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 md:pt-40 md:pb-14">
        <div className="max-w-2xl space-y-4 md:space-y-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D2E3AA]">
            For Bangladesh RMG export teams
          </p>

          <h1
            id="hero-heading"
            className="text-[2rem] sm:text-5xl lg:text-[3.5rem] font-bold font-display tracking-[-0.03em] leading-[1.08] text-white"
          >
            Catch LC &amp; document errors before the bank does.
          </h1>

          <p className="text-[0.9375rem] sm:text-lg text-white/90 max-w-xl leading-relaxed">
            ExportOps reads your Invoice, Packing List, LC, B/L and UD in English and{' '}
            <span className="font-bengali leading-relaxed">বাংলা</span>, then runs 28 checks so the
            bank finds nothing to reject.
          </p>

          <div className="flex flex-col md:flex-row md:items-center gap-4 md:gap-6 pt-1">
            <Link
              href="/signup"
              className="inline-flex w-full md:w-auto justify-center items-center gap-2 rounded-xl bg-white hover:bg-[#D2E3AA] text-[#165144] font-semibold text-sm h-12 px-6 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D2E3AA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#041412]"
            >
              <span>Start free 30-day pilot</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              href="#how-it-works"
              className="inline-flex items-center justify-center md:justify-start gap-1.5 min-h-11 text-sm font-medium text-white/90 underline-offset-4 hover:underline hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D2E3AA] rounded"
            >
              <span>See it catch an error</span>
              <ArrowDown className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <p className="mt-6 text-[11px] text-white/70 md:absolute md:right-8 md:bottom-4 md:mt-0">
          Sample photo: container terminal
        </p>
      </div>
    </section>
  );
}
