'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

/**
 * Ambient beat-synced product intro film player:
 * - Auto-plays seamlessly in a continuous loop, muted by default.
 * - Zero play/pause, timeline, or native controls (cannot be paused).
 * - Single sleek floating Sound On / Off toggle pill in bottom-right.
 */
export default function IntroFilmPlayer() {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);
  // The 2 MB film loads only when it nears the viewport, so it never competes with the hero.
  const [inView, setInView] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const el = frameRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: '300px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !inView || reducedMotion) return;
    v.muted = true;
    const playPromise = v.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Autoplay policy fallback — muted autoplay is universally permitted in modern browsers
      });
    }
  }, [inView, reducedMotion]);

  function toggleSound() {
    const v = videoRef.current;
    if (!v) return;
    const nextMuted = !muted;
    v.muted = nextMuted;
    if (!nextMuted && v.paused) {
      void v.play().catch(() => {});
    }
    setMuted(nextMuted);
  }

  return (
    <div
      ref={frameRef}
      className="dark-stage relative rounded-2xl overflow-hidden border border-line-strong bg-[#050808] shadow-2xl aspect-video select-none"
    >
      <video
        ref={videoRef}
        src={inView ? '/videos/exportops-intro.mp4' : undefined}
        loop
        muted={muted}
        playsInline
        preload="metadata"
        controls={false}
        disablePictureInPicture
        controlsList="nodownload noplaybackrate nofullscreen"
        aria-label="ExportOps animated product features showcase"
        className="w-full h-full object-cover pointer-events-none select-none"
      />

      {/* Subtle corner label */}
      <div className="pointer-events-none absolute top-4 left-4 hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-md bg-black/60 backdrop-blur-sm border border-white/15 text-[11px] font-mono text-white/85">
        <span>Platform Overview</span>
      </div>

      {/* ONLY interactive control: Sound On / Off pill (no play/pause controls) */}
      <button
        type="button"
        onClick={toggleSound}
        aria-pressed={!muted}
        aria-label={muted ? 'Turn sound on' : 'Mute sound'}
        className="absolute bottom-4 right-4 z-20 inline-flex items-center gap-2 rounded-full bg-black/70 hover:bg-black/85 backdrop-blur-md border border-white/20 text-white text-xs font-semibold px-3.5 py-2 transition-colors shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#41B784] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
      >
        {muted ? (
          <>
            <VolumeX className="w-4 h-4 text-white/80" />
            <span>Sound On</span>
          </>
        ) : (
          <>
            <Volume2 className="w-4 h-4 text-[#41B784]" />
            <span>Mute Sound</span>
          </>
        )}
      </button>
    </div>
  );
}
