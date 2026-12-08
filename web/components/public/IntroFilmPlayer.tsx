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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    const playPromise = v.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Autoplay policy fallback — muted autoplay is universally permitted in modern browsers
      });
    }
  }, []);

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
    <div className="relative rounded-3xl overflow-hidden border border-line-strong bg-[#050808] shadow-2xl aspect-video select-none">
      <video
        ref={videoRef}
        src="/videos/exportops-intro.mp4"
        autoPlay
        loop
        muted={muted}
        playsInline
        preload="auto"
        controls={false}
        disablePictureInPicture
        controlsList="nodownload noplaybackrate nofullscreen"
        aria-label="ExportOps animated product features showcase"
        className="w-full h-full object-cover pointer-events-none select-none"
      />

      {/* Subtle corner badge */}
      <div className="pointer-events-none absolute top-4 left-4 hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-[11px] font-mono text-white/85">
        <span className="w-1.5 h-1.5 rounded-full bg-[#41B784] animate-pulse" />
        <span>Product Film · 120 BPM</span>
      </div>

      {/* ONLY interactive control: Sound On / Off pill (no play/pause controls) */}
      <button
        type="button"
        onClick={toggleSound}
        aria-pressed={!muted}
        aria-label={muted ? 'Turn sound on' : 'Mute sound'}
        className="absolute bottom-4 right-4 z-20 inline-flex items-center gap-2 rounded-full bg-black/70 hover:bg-black/85 backdrop-blur-md border border-white/20 text-white text-xs font-semibold px-3.5 py-2 transition-all shadow-lg"
      >
        {muted ? (
          <>
            <VolumeX className="w-4 h-4 text-white/80" />
            <span>Sound On</span>
          </>
        ) : (
          <>
            <Volume2 className="w-4 h-4 text-[#41B784]" />
            <span>Sound Active</span>
            <span className="inline-flex items-end gap-0.5 h-3 ml-0.5" aria-hidden="true">
              <span className="w-0.5 h-2 bg-[#41B784] rounded-full animate-pulse" />
              <span className="w-0.5 h-3 bg-[#D2E3AA] rounded-full animate-pulse" />
              <span className="w-0.5 h-1.5 bg-[#41B784] rounded-full animate-pulse" />
            </span>
          </>
        )}
      </button>
    </div>
  );
}
