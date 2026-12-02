import Link from 'next/link';
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  FileSearch,
  Globe2,
  Lock,
  PlayCircle,
  Scale,
  ShieldCheck,
  Smartphone,
  UploadCloud,
  Users,
} from 'lucide-react';
import Reveal from '@/components/public/Reveal';
import HeroSimulator from '@/components/public/HeroSimulator';
import RuleCatalogueExplorer from '@/components/public/RuleCatalogueExplorer';
import FaqAccordion from '@/components/public/FaqAccordion';

export default function LandingPage() {
  return (
    <div className="relative overflow-hidden">
      {/* Ambient animated background glows */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/4 w-[520px] h-[520px] rounded-full bg-emerald-500/15 blur-[130px] animate-ambient-pulse" />
        <div
          className="absolute top-1/3 -right-24 w-[420px] h-[420px] rounded-full bg-cyan-500/10 blur-[120px] animate-ambient-pulse"
          style={{ animationDelay: '3s' }}
        />
      </div>

      {/* ── HERO SECTION ── */}
      <section className="relative bg-dot-grid border-b border-line">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-20 sm:pt-24 sm:pb-28 space-y-12">
          <div className="text-center space-y-6 max-w-4xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-1/90 border border-emerald-500/35 text-xs font-medium text-emerald-300 shadow-[0_0_25px_rgba(16,185,129,0.18)]">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>AI Control Tower for Bangladeshi RMG Exporters &middot; English &amp; বাংলা</span>
            </div>

            <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-ink-1 leading-[1.08]">
              Catch export document errors{' '}
              <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-emerald-400 bg-clip-text text-transparent animate-gradient-x">
                before your shipment gets stuck.
              </span>
            </h1>

            <p className="max-w-2xl mx-auto text-base sm:text-lg text-ink-3 leading-relaxed">
              ExportOps reads your invoices, packing lists and LCs — in English and Bengali —
              checks them against each other, and tracks your LC and bond deadlines.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
              <Link
                href="/signup"
                className="group relative overflow-hidden inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-6 py-3.5 shadow-[0_0_30px_rgba(16,185,129,0.3)] transition-all hover:-translate-y-0.5"
              >
                <span className="pointer-events-none absolute inset-0 w-1/3 bg-white/30 blur-md animate-shine" />
                <span className="relative">Start your free 30-day pilot</span>
                <ArrowRight className="relative w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <a
                href="#live-demo"
                className="inline-flex items-center gap-2 rounded-xl border border-line-strong bg-surface-1/80 hover:bg-surface-2 text-ink-1 font-medium text-sm px-6 py-3.5 transition-all hover:-translate-y-0.5"
              >
                <PlayCircle className="w-4 h-4 text-emerald-400" />
                <span>Try interactive walkthrough</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-xs text-ink-3">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>30-day free pilot · No card required</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Human confirmation on every document</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>23 deterministic rules (R01–R23)</span>
              </span>
            </div>
          </div>

          <Reveal delayMs={100}>
            <HeroSimulator />
          </Reveal>
        </div>
      </section>

      {/* ── THE PROBLEM ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-20 space-y-10 border-b border-line">
        <Reveal>
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-emerald-400">
              The Problem
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-ink-1">
              One paperwork mismatch can freeze a shipment at the bank or port.
            </h2>
            <p className="text-sm sm:text-base text-ink-3">
              Managing commercial invoices, packing lists, LCs, and UDs across Excel sheets and
              WhatsApp threads creates three recurring blind spots.
            </p>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              num: '01',
              title: 'Document errors found too late',
              body: 'A mismatch in party name, quantity, amount, date, or port is usually caught only at the bank or port — when fixing it delays payment or forces costly air-freight.',
            },
            {
              num: '02',
              title: 'Deadlines tracked by hand',
              body: 'LC expiry, latest shipment date, presentation periods, and UD/bond validity live across paper files and personal memory.',
            },
            {
              num: '03',
              title: 'LC & bond balances in spreadsheets',
              body: 'Reconciling cumulative invoices against LC tolerance or UD entitlements after multiple partial shipments takes hours of manual work.',
            },
          ].map((p, idx) => (
            <Reveal key={p.num} delayMs={idx * 90}>
              <div className="hover-card-lift h-full rounded-2xl bg-surface-1 border border-line hover:border-line-strong p-6 space-y-3">
                <div className="text-xs font-mono font-bold text-rose-400">{p.num}</div>
                <h3 className="text-base font-semibold text-ink-1">{p.title}</h3>
                <p className="text-sm text-ink-3 leading-relaxed">{p.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS (ANIMATED 3-STEP PIPELINE) ── */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-20 space-y-10 border-b border-line">
        <Reveal>
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-emerald-400">
              How it works
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-ink-1">
              From phone photo to bank-ready verification in under 10 minutes.
            </h2>
          </div>
        </Reveal>

        <div className="relative">
          {/* Flowing animated connector line on desktop */}
          <div className="hidden md:block absolute top-10 left-[16%] right-[16%] h-0.5 bg-line overflow-hidden">
            <div className="h-full w-1/3 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-electric-stream" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
            {[
              {
                step: '01',
                icon: UploadCloud,
                title: 'Upload PDFs or phone photos',
                body: 'Drop your LC, commercial invoice, and packing list — scans or mobile photos in English and বাংলা. Uploaded straight to private per-company storage.',
              },
              {
                step: '02',
                icon: FileSearch,
                title: 'Review with page highlights',
                body: 'OCR + Gemini pre-fill the structured form and highlight each matched field on the original scan. Nothing is treated as truth until a person confirms.',
              },
              {
                step: '03',
                icon: ShieldCheck,
                title: 'Ship with deterministic checks',
                body: '23 transparent rules immediately compare every confirmed document against the LC and packing list while BondIQ updates balances and deadline alerts.',
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.step} delayMs={idx * 110}>
                  <div className="hover-card-lift h-full rounded-2xl bg-surface-1 border border-line-strong p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400 animate-glow">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-mono text-ink-3">STEP {item.step}</span>
                    </div>
                    <h3 className="text-base font-semibold text-ink-1">{item.title}</h3>
                    <p className="text-sm text-ink-3 leading-relaxed">{item.body}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── DETERMINISTIC RULE ENGINE SHOWCASE ── */}
      <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-20 space-y-8 border-b border-line">
        <Reveal>
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-emerald-400">
              AI Reads · Rules Judge
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-ink-1">
              23 deterministic rules your banker can follow line by line.
            </h2>
            <p className="text-sm sm:text-base text-ink-3">
              We never let an LLM guess whether a shipment is compliant. Every discrepancy shows
              both values side by side with a link straight to the source document.
            </p>
          </div>
        </Reveal>

        <Reveal delayMs={80}>
          <RuleCatalogueExplorer />
        </Reveal>
      </section>

      {/* ── BILINGUAL + BONDIQ + ALERTS GRID ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-20 space-y-10 border-b border-line">
        <Reveal>
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-emerald-400">
              Built for Bangladesh RMG
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-ink-1">
              Bangla paperwork, BondIQ balances, and Asia/Dhaka alerts out of the box.
            </h2>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              icon: Smartphone,
              title: 'English & বাংলা OCR + Vision',
              body: 'Reads mixed English/Bengali stamps and party names (e.g. স্যাম্পল গার্মেন্টস লিমিটেড), preserves Unicode text, and normalizes Bengali numerals (০১২৩৪৫৬৭৮৯ → 0123456789).',
            },
            {
              icon: Scale,
              title: 'BondIQ LC & UD Tracker',
              body: 'Live remaining LC balance including ± tolerance from confirmed invoices, plus manual UD, back-to-back LC, and bond licence utilization tracking with audited overrides.',
            },
            {
              icon: BellRing,
              title: 'Daily Asia/Dhaka Digests',
              body: 'Automated alerts at 14, 7, 3, 1, and 0 days ahead of LC expiry, latest shipment date, and bond expiry — both in-app and via daily 9:00 AM Bangladesh email digests.',
            },
            {
              icon: Users,
              title: 'Team Roles & Audit Trail',
              body: 'Owner, admin, and member roles with email invites, plus an immutable audit log comparing raw AI output against human-confirmed fields.',
            },
            {
              icon: Lock,
              title: 'Row-Level Tenant Isolation',
              body: 'Every company workspace is enforced by PostgreSQL row-level security, private storage buckets, 5-minute signed URLs, and owner-controlled full data deletion.',
            },
            {
              icon: Globe2,
              title: 'Global Export Readiness',
              body: 'Document-type and rule-driven engine supporting international ISO currencies, Incoterms, and multi-language OCR ready for regional RMG markets.',
            },
          ].map((card, idx) => {
            const Icon = card.icon;
            return (
              <Reveal key={card.title} delayMs={idx * 70}>
                <div className="hover-card-lift h-full rounded-2xl bg-surface-1 border border-line hover:border-emerald-500/30 p-6 space-y-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-semibold text-ink-1">{card.title}</h3>
                  <p className="text-sm text-ink-3 leading-relaxed font-bengali">{card.body}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* ── PRIVACY & TRUST BAND ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 border-b border-line">
        <Reveal>
          <div className="relative rounded-2xl bg-gradient-to-br from-surface-1 via-surface-1 to-emerald-950/30 border border-line-strong p-6 sm:p-10 overflow-hidden">
            <div className="pointer-events-none absolute top-0 left-0 right-0 h-px overflow-hidden">
              <div className="h-full w-1/3 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-border-beam" />
            </div>

            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
              <div className="space-y-3 max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
                  <Lock className="w-4 h-4" />
                  <span>Responsible AI &amp; Privacy</span>
                </div>
                <h2 className="text-2xl font-bold text-ink-1">
                  Your buyer names, unit prices, and bank details stay strictly private.
                </h2>
                <ul className="space-y-2 text-sm text-ink-3">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      Private per-company workspace enforced by database RLS and isolated storage prefixes.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      Real customer documents are processed only through a paid, no-training Gemini API tier.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      Owners can permanently wipe all files and database records from Settings at any time.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="flex flex-wrap gap-3 shrink-0">
                <Link
                  href="/pricing"
                  className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-5 py-3 transition-colors"
                >
                  View plans &amp; pricing
                </Link>
                <Link
                  href="/privacy"
                  className="rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] text-ink-1 text-sm font-medium px-5 py-3 transition-colors"
                >
                  Read privacy policy
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ── INTERACTIVE FAQ ── */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-20 space-y-8 border-b border-line">
        <Reveal>
          <div className="text-center space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-emerald-400">FAQ</div>
            <h2 className="text-2xl sm:text-3xl font-bold text-ink-1">
              Frequently asked questions
            </h2>
          </div>
        </Reveal>
        <Reveal delayMs={80}>
          <FaqAccordion />
        </Reveal>
      </section>

      {/* ── FINAL CTA BANNER ── */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-20">
        <Reveal>
          <div className="relative rounded-3xl border border-emerald-500/35 bg-surface-1 p-8 sm:p-14 text-center space-y-6 overflow-hidden shadow-[0_0_80px_-20px_rgba(16,185,129,0.25)]">
            <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-48 rounded-full bg-emerald-500/20 blur-3xl animate-ambient-pulse" />
            <h2 className="relative text-2xl sm:text-4xl font-extrabold text-ink-1">
              Ready to catch discrepancies before the bank does?
            </h2>
            <p className="relative max-w-xl mx-auto text-sm sm:text-base text-ink-3">
              Start a free 30-day Pilot with sample data or your own anonymised shipping documents.
              No installation, works on laptops and phones.
            </p>
            <div className="relative flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-6 py-3.5 transition-all hover:-translate-y-0.5"
              >
                <span>Start your free 30-day pilot</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className="rounded-xl border border-line-strong bg-surface-2 hover:bg-white/[0.06] text-ink-1 font-medium text-sm px-6 py-3.5 transition-colors"
              >
                Sign in
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
