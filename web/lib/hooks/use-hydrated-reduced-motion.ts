'use client';

import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

export function subscribeReducedMotion(onChange: () => void): () => void {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

export function getReducedMotionSnapshot(): boolean {
  return window.matchMedia(QUERY).matches;
}

/** Server and hydration render `false`; updates to the real preference after hydration. */
export function getReducedMotionServerSnapshot(): boolean {
  return false;
}

export function useHydratedReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
}
