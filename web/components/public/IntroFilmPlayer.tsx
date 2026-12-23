'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useHydratedReducedMotion } from '@/lib/hooks/use-hydrated-reduced-motion';

export interface IntroFilmPlayerProps {
  /** Optional callback invoked once the video metadata reports a valid finite duration in seconds. */
  onDurationLoaded?: (seconds: number) => void;
  /** Optional bottom-left process strip caption (e.g. "Upload → AI reads → Rules judge → Bank pack"). */
  captionStrip?: string;
  /** When true, omits outer border/radius/shadow so a parent frame controls the card chrome. */
  frameless?: boolean;
  /** When true, applies a dark gradient overlay so bright poster skies do not glare on dark stages. */
  posterScrim?: boolean;
}

/**
 * Product intro film player:
 * - Auto-plays muted by default unless prefers-reduced-motion is active.
 * - Under reduced motion, stays static on the poster image until the visitor presses Play.
 * - Exposes Pause/Play and Sound On/Mute controls plus WebVTT captions.
 */
export default function IntroFilmPlayer({
  onDurationLoaded,
  captionStrip,
  frameless = false,
  posterScrim = false,
}: IntroFilmPlayerProps = {}) {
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

  const handleLoadedMetadata = () => {
    const v = videoRef.current;
    if (v && Number.isFinite(v.duration) && v.duration > 0) {
      onDurationLoaded?.(v.duration);
    }
  };

  useEffect(() => {
    const v = videoRef.current;
    if (v && Number.isFinite(v.duration) && v.duration > 0) {
      onDurationLoaded?.(v.duration);
    }
  }, [onDurationLoaded]);

  const showStaticPoster = prefersReduced && !hasUserStarted && !playing;

  return (
    <div
      className={
        frameless
          ? 'dark-stage relative overflow-hidden bg-app aspect-video select-none w-full'
          : 'dark-stage relative rounded-2xl overflow-hidden border border-line-strong bg-[#050808] shadow-2xl aspect-video select-none'
      }
    >
      <video
        ref={videoRef}
        src="/videos/exportops-intro.mp4"
        poster="/images/hero-poster.jpg"
        autoPlay={!prefersReduced}
        loop
        muted={muted}
        playsInline
        preload="metadata"
        controls={false}
        disablePictureInPicture
        controlsList="nodownload noplaybackrate nofullscreen"
        onLoadedMetadata={handleLoadedMetadata}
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

      {posterScrim && (
        <div
          aria-hidden="true"
          data-poster-scrim="true"
          className={`pointer-events-none absolute inset-0 z-[5] transition-opacity duration-300 ${
            playing ? 'opacity-45' : 'opacity-100'
          }`}
          style={{
            background:
              'linear-gradient(180deg, rgba(10, 20, 17, 0.58) 0%, rgba(10, 20, 17, 0.24) 38%, rgba(10, 20, 17, 0.14) 64%, rgba(10, 20, 17, 0.64) 100%)',
          }}
        />
      )}

      {/* Subtle corner label */}
      <div className="pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 z-10 inline-flex items-center gap-2 px-3 py-1 rounded-md bg-black/65 backdrop-blur-sm border border-white/15 text-[11px] font-mono text-white/90">
        <span>Platform Overview</span>
      </div>

      {captionStrip && (
        <div className="pointer-events-none hidden sm:block absolute left-5 bottom-4 z-10 font-mono text-xs text-ink-2 px-2.5 py-1.5 rounded-lg bg-[#0A1411]/85 border border-line">
          {captionStrip}
        </div>
      )}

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
