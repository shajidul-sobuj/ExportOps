/**
 * Pure state/timing logic for the LandingDemoCard autoplay loop and quantity interpolation.
 * Kept framework-free so Vitest can verify reduced-motion, pause guards, and timing directly.
 */

export const DEMO_BEFORE_HOLD_MS = 3200;
export const DEMO_AFTER_HOLD_MS = 3200;
export const DEMO_QTY_BEFORE = 5940;
export const DEMO_QTY_AFTER = 6000;
export const DEMO_QTY_COUNT_MS = 680;

export interface DemoAutoplayGuards {
  prefersReduced: boolean;
  inView: boolean;
  userPaused: boolean;
  hovered: boolean;
  focused: boolean;
}

/**
 * Autoplay runs only when reduced motion is off, the card is in view, the user has not
 * manually clicked a toggle, and the card is neither hovered nor focused.
 */
export function shouldAutoplayDemo(guards: DemoAutoplayGuards): boolean {
  return (
    !guards.prefersReduced &&
    guards.inView &&
    !guards.userPaused &&
    !guards.hovered &&
    !guards.focused
  );
}

/** Returns the next toggle state and how long to wait before transitioning. */
export function getNextDemoStep(after: boolean): { nextAfter: boolean; delayMs: number } {
  return {
    nextAfter: !after,
    delayMs: after ? DEMO_AFTER_HOLD_MS : DEMO_BEFORE_HOLD_MS,
  };
}

/** Smooth cubic ease-out integer interpolation for the 5,940 <-> 6,000 quantity counter. */
export function interpolateDemoQty(from: number, to: number, progress: number): number {
  const clamped = Math.max(0, Math.min(1, progress));
  const eased = 1 - Math.pow(1 - clamped, 3);
  return Math.round(from + (to - from) * eased);
}

export interface DemoAutoplayTimerHandle {
  cancel: () => void;
}

/**
 * Schedules one autoplay transition if all guards permit it.
 * Returns a cancel handle (no-op if autoplay is disabled).
 */
export function scheduleDemoAutoplayStep(
  after: boolean,
  guards: DemoAutoplayGuards,
  onAdvance: (nextAfter: boolean) => void,
): DemoAutoplayTimerHandle {
  if (!shouldAutoplayDemo(guards)) {
    return { cancel: () => {} };
  }

  const { nextAfter, delayMs } = getNextDemoStep(after);
  const id = setTimeout(() => {
    onAdvance(nextAfter);
  }, delayMs);

  return {
    cancel: () => clearTimeout(id),
  };
}
