'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useHydratedReducedMotion } from '@/lib/hooks/use-hydrated-reduced-motion';

/**
 * Product intro film player:
 * - Auto-plays muted by default unless prefers-reduced-motion is active.
 * - Under reduced motion, stays static on the poster image until the visitor presses Play.
 * - Exposes Pause/Play and Sound On/Mute controls plus WebVTT captions.
 */
export default function IntroFilmPlayer() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const prefersReduced = useHydratedReducedMotion();
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [hasUserStarted, setHasUserStarted] = useState(false);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    if (prefersReduced) {
      v.pause();
      setPlaying(false);
      return;
    }

    v.muted = true;
    const playPromise = v.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          setPlaying(true);
        })
        .catch(() => {
          setPlaying(false);
        });
    }
  }, [prefersReduced]);

  function togglePlayback() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      setHasUserStarted(true);
      const p = v.play();
      if (p && typeof p.then === 'function') {
        p.then(() => setPlaying(true)).catch(() => setPlaying(false));
      } else {
        setPlaying(true);
      }
    } else {
      v.pause();
      setPlaying(false);
    }
  }

  function toggleSound() {
    const v = videoRef.current;
    if (!v) return;
    const nextMuted = !muted;
    v.muted = nextMuted;
    if (!nextMuted && v.paused && !prefersReduced) {
      void v.play().then(() => setPlaying(true)).catch(() => {});
    }
    setMuted(nextMuted);
  }

  const showStaticPoster = prefersReduced && !hasUserStarted && !playing;

  return (
    <div className="dark-stage relative rounded-2xl overflow-hidden border border-line-strong bg-[#050808] shadow-2xl aspect-video select-none">
      <video
        ref={videoRef}
        src="/videos/exportops-intro.mp4"
        poster="/images/hero-poster.jpg"
        autoPlay={!prefersReduced}
        loop
        muted={muted}
        playsInline
        preload={prefersReduced ? 'metadata' : 'auto'}
        controls={false}
        disablePictureInPicture
        controlsList="nodownload noplaybackrate nofullscreen"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        aria-label="ExportOps animated product features showcase"
        className={`w-full h-full object-cover pointer-events-none select-none ${
          showStaticPoster ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <track
          kind="captions"
          src="/videos/exportops-intro.vtt"
          srcLang="en"
          label="English captions"
          default
        />
      </video>

      {showStaticPoster && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/images/hero-poster.jpg"
          alt="ExportOps platform overview static preview"
          width={1280}
          height={720}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}

      {/* Subtle corner label */}
      <div className="pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 inline-flex items-center gap-2 px-3 py-1 rounded-md bg-black/65 backdrop-blur-sm border border-white/15 text-[11px] font-mono text-white/90">
        <span>Platform Overview</span>
      </div>

      {/* Accessible Pause/Play + Sound controls */}
      <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={togglePlayback}
          aria-pressed={playing}
          aria-label={playing ? 'Pause overview video' : 'Play overview video'}
          className="inline-flex items-center gap-1.5 rounded-full bg-black/75 hover:bg-black/90 backdrop-blur-md border border-white/20 text-white text-xs font-semibold px-3.5 py-2 transition-colors shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          {playing ? (
            <>
              <Pause className="w-3.5 h-3.5 text-white/90 shrink-0" aria-hidden="true" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 text-[#41B784] shrink-0" aria-hidden="true" />
              <span>Play</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={!muted}
          aria-label={muted ? 'Turn sound on' : 'Mute sound'}
          className="inline-flex items-center gap-1.5 rounded-full bg-black/75 hover:bg-black/90 backdrop-blur-md border border-white/20 text-white text-xs font-semibold px-3.5 py-2 transition-colors shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          {muted ? (
            <>
              <VolumeX className="w-4 h-4 text-white/85 shrink-0" aria-hidden="true" />
              <span>Sound On</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 text-[#41B784] shrink-0" aria-hidden="true" />
              <span>Mute Sound</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
