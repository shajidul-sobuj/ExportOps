import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight } from 'lucide-react';

/**
 * Photo-led landing hero.
 * - Desktop (md+): one full-bleed photo under a flat dark scrim; white copy sits in the lower part. The hero is shorter than the viewport so the next heading peeks in.
 * - Phone: photo on top (16:10, no text over it), copy and a full-width primary button below.
 * The photo is decorative (alt=""): the h1 carries the meaning.
 * Contrast of the copy against the photo is asserted in e2e/landing.spec.ts — re-run it when the
 * photo changes.
 */
export default function PhotoHero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="dark-stage relative isolate overflow-hidden bg-[#041412] text-white md:flex md:min-h-[max(34rem,calc(100svh_-_12.5rem))] md:items-end"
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
        {/* Desktop only: a flat dark scrim (no gradient) so white copy reads on every part of the photo. */}
        <div aria-hidden="true" className="absolute inset-0 hidden md:block bg-[#041412]/65" />
      </div>

      <div className="relative w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 md:pt-36 md:pb-14">
        <div className="max-w-[40rem] space-y-4 md:space-y-5">
          <p className="text-xs sm:text-[13px] font-semibold uppercase tracking-[0.12em] text-[#D2E3AA]">
            For Bangladesh RMG export teams
          </p>

          <h1
            id="hero-heading"
            className="font-display text-[1.875rem]/[1.12] sm:text-5xl/[1.08] lg:text-[3.5rem]/[1.08] font-bold tracking-[-0.02em] text-white text-balance"
          >
            Catch LC &amp; document errors before the bank does.
          </h1>

          <p className="text-base/[1.6] sm:text-[1.125rem]/[1.6] text-white/90 max-w-xl">
            Cross-check your invoice, packing list, LC, B/L and UD against 28 bank rules, in English
            or <span lang="bn" className="font-bengali leading-relaxed">বাংলা</span>, before you submit.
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

      </div>
    </section>
  );
}
