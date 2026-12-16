'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, Pause, Play, PlayCircle } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useHydratedReducedMotion } from '@/lib/hooks/use-hydrated-reduced-motion';

const BG_FALLBACK_DURATION_SEC = 15;
const INTRO_DURATION_LABEL = '0:18';

export function formatPlaybackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Full-width silent looping background-video hero (WCAG 2.2.2 + 1.4.3 compliant):
 * - Silent, looping 15s 3-scene ambient maritime footage with instant poster frame.
 * - Dark gradient scrim guarantees >= 4.5:1 contrast across all scenes.
 * - Always-visible Pause/Play control at lower-left with dynamic accessible label
 *   ("Pause the background video" / "Play the background video"), live playback time,
 *   and a thin progress bar along the bottom edge.
 * - Under `prefers-reduced-motion: reduce`, renders a static representative still image.
 * - Separate accessible dialog opens the introduction video with sound, captions, and
 *   full controls while pausing the background video and restoring focus on close.
 */
export default function VideoHero() {
  const reducedMotion = useHydratedReducedMotion();
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);
  const introVideoRef = useRef<HTMLVideoElement | null>(null);
  const introTriggerRef = useRef<HTMLButtonElement | null>(null);

  const [userPaused, setUserPaused] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(BG_FALLBACK_DURATION_SEC);
  const [introOpen, setIntroOpen] = useState(false);

  // Sync background video playback with reduced-motion, user pause state, and intro dialog state
  useEffect(() => {
    const video = bgVideoRef.current;
    if (!video) return;

    if (reducedMotion || userPaused || introOpen) {
      video.pause();
      setIsPlaying(false);
      return;
    }

    video.muted = true;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      setIsPlaying(!video.paused);
    }
  }, [reducedMotion, userPaused, introOpen]);

  // Smooth progress updates while background video plays
  useEffect(() => {
    if (reducedMotion || !isPlaying || introOpen) return;
    let rafId = 0;
    const tick = () => {
      const video = bgVideoRef.current;
      if (video && !video.paused) {
        setCurrentTime(video.currentTime);
        if (Number.isFinite(video.duration) && video.duration > 0) {
          setDuration(video.duration);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [reducedMotion, isPlaying, introOpen]);

  // Auto-play intro video with sound when dialog opens; pause cleanly when closed
  useEffect(() => {
    if (!introOpen) {
      const v = introVideoRef.current;
      if (v) {
        v.pause();
        v.currentTime = 0;
      }
      return;
    }

    const timer = window.setTimeout(() => {
      const v = introVideoRef.current;
      if (!v) return;
      v.muted = false;
      const playPromise = v.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // User can click native play control if browser blocks unmuted autoplay
        });
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [introOpen]);

  const handleTogglePause = useCallback(() => {
    const video = bgVideoRef.current;
    if (!video) return;

    if (video.paused || userPaused) {
      setUserPaused(false);
      video.muted = true;
      const p = video.play();
      if (p && typeof p.then === 'function') {
        p.then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      } else {
        setIsPlaying(true);
      }
    } else {
      setUserPaused(true);
      video.pause();
      setIsPlaying(false);
    }
  }, [userPaused]);

  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const pausedState = userPaused || !isPlaying;

  return (
    <>
      <section
        aria-label="ExportOps introduction"
        className="dark-stage relative w-full overflow-hidden border-b border-white/10 bg-[#041412] text-white min-h-[560px] lg:h-[calc(100svh-12rem)] lg:min-h-[600px] lg:max-h-[720px] flex flex-col justify-between"
      >
        {/* Background media layer: static poster under reduced-motion, silent looping video otherwise */}
        <div aria-hidden="true" className="absolute inset-0 select-none pointer-events-none">
          {reducedMotion ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src="/images/hero-poster.jpg"
              alt=""
              className="h-full w-full object-cover object-center"
            />
          ) : (
            <video
              ref={bgVideoRef}
              src="/videos/hero-ambient.mp4"
              poster="/images/hero-poster.jpg"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              controls={false}
              disablePictureInPicture
              tabIndex={-1}
              aria-hidden="true"
              onLoadedMetadata={(e) => {
                const d = e.currentTarget.duration;
                if (Number.isFinite(d) && d > 0) setDuration(d);
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              className="h-full w-full object-cover object-center"
            />
          )}

          {/* High-contrast institutional dark overlays (WCAG 1.4.3 >= 4.5:1 even on brightest frames) */}
          <div className="absolute inset-0 bg-[#041412]/[0.48]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#041412]/[0.94] via-[#051a17]/80 to-[#041412]/[0.42]" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#041412]/90 via-transparent to-[#041412]/40" />
        </div>

        {/* Left-aligned HTML content */}
        <div className="relative z-10 flex-1 flex items-center">
          <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 lg:py-20">
            <div className="max-w-2xl space-y-5 text-left">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#D2E3AA]">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#41B784]" />
                <span>Pre-shipment compliance for Bangladesh RMG</span>
              </p>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-bold font-display tracking-[-0.03em] leading-[1.08] text-white">
                Catch LC &amp; document errors{' '}
                <span className="text-[#41B784]">before the bank does.</span>
              </h1>

              <p className="text-base sm:text-lg text-white/90 max-w-xl leading-relaxed">
                ExportOps reads your Commercial Invoice, Packing List, LC, Bill of Lading and UD in
                English and <span className="font-bengali leading-relaxed">বাংলা</span>, then runs
                28 deterministic checks so the bank finds nothing to reject.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                <Link
                  href="/signup"
                  className="inline-flex w-full sm:w-auto justify-center items-center gap-2 rounded-xl bg-[#41B784] hover:bg-[#52c693] text-[#0B1612] font-semibold text-sm h-11 px-5 transition-colors shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D2E3AA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#041412]"
                >
                  <span>Start free 30-day pilot</span>
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </Link>

                <button
                  ref={introTriggerRef}
                  type="button"
                  onClick={() => setIntroOpen(true)}
                  className="inline-flex w-full sm:w-auto justify-center items-center gap-2 rounded-xl bg-[#0b2320]/85 hover:bg-[#11332e] border border-white/30 text-white font-medium text-sm h-11 px-5 transition-colors backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D2E3AA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#041412]"
                >
                  <PlayCircle className="w-4 h-4 text-[#41B784] shrink-0" aria-hidden="true" />
                  <span>Watch the intro video (with sound, {INTRO_DURATION_LABEL})</span>
                </button>
              </div>

              <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-white/80">
                {[
                  'No card needed',
                  'Never used for AI training',
                  'Human-confirmed before any check',
                ].map((item) => (
                  <li key={item} className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-[#41B784] shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Lower-left WCAG 2.2.2 Pause/Play control + live playback position */}
        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-3">
            {reducedMotion ? (
              <span className="inline-flex items-center gap-2 rounded-lg bg-[#041412]/80 border border-white/20 px-3 py-1.5 text-xs font-medium text-white/85 backdrop-blur-sm">
                <span>Still image shown (reduced motion)</span>
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleTogglePause}
                  aria-label={
                    pausedState
                      ? 'Play video — Play the background video'
                      : 'Pause video — Pause the background video'
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#041412]/85 hover:bg-[#0c2622] border border-white/25 px-3 py-1.5 text-xs font-semibold text-white transition-colors backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D2E3AA]"
                >
                  {pausedState ? (
                    <>
                      <Play className="w-3.5 h-3.5 text-[#41B784]" aria-hidden="true" />
                      <span>Play video</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5 text-[#41B784]" aria-hidden="true" />
                      <span>Pause video</span>
                    </>
                  )}
                </button>

                <span
                  aria-label="Background video playback position"
                  className="font-mono tabular-nums text-xs text-white/85 bg-[#041412]/65 border border-white/15 rounded-md px-2 py-1 backdrop-blur-sm"
                >
                  {formatPlaybackTime(currentTime)} / {formatPlaybackTime(duration)}
                </span>
              </>
            )}
          </div>

          <Link
            href="/login"
            className="text-xs font-medium text-white/85 hover:text-[#D2E3AA] underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D2E3AA] rounded"
          >
            Or open the interactive Demo Workspace →
          </Link>
        </div>

        {/* Thin playback position line along the bottom edge */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 z-20 h-[3px] bg-white/20"
        >
          <div
            className="h-full bg-[#41B784] transition-[width] duration-150 ease-linear"
            style={{ width: reducedMotion ? '0%' : `${progressPct}%` }}
          />
        </div>
      </section>

      {/* Separate accessible dialog for the introduction video with sound, captions & controls */}
      <Dialog open={introOpen} onOpenChange={setIntroOpen}>
        <DialogContent
          title="ExportOps introduction video"
          description={`Platform overview with sound and English captions (${INTRO_DURATION_LABEL}, sample workflow preview).`}
          size="lg"
          className="max-w-4xl"
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            introTriggerRef.current?.focus();
          }}
        >
          <div className="space-y-3">
            <div className="dark-stage overflow-hidden rounded-xl border border-line bg-[#041412] aspect-video">
              <video
                ref={introVideoRef}
                src="/videos/exportops-intro.mp4"
                poster="/images/hero-poster.jpg"
                controls
                playsInline
                preload="metadata"
                className="h-full w-full object-contain bg-black"
              >
                <track
                  kind="captions"
                  src="/videos/exportops-intro.vtt"
                  srcLang="en"
                  label="English captions"
                  default
                />
                Your browser does not support embedded video playback.
              </video>
            </div>
            <p className="text-xs text-ink-3">
              Sample product walkthrough with English captions enabled. Background hero video stays
              paused while this dialog is open.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
